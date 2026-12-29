#!/usr/bin/env python3
"""Packs a signed "Lily Planner.app" into a Mac installer (.pkg) without needing a Mac.
usage: mac-installer.py <folder holding Lily Planner.app> <output.pkg> <version>"""
import gzip, hashlib, io, os, stat, struct, subprocess, sys, tempfile, zlib
from xml.sax.saxutils import escape
root, out, ver = sys.argv[1:4]
APP = 'Lily Planner.app'; ID = 'com.lilyplanner.app.pkg'
assert os.path.isfile(f'{root}/{APP}/Contents/MacOS/Lily Planner'), 'app not found'

def tree(base, top):
    yield '.'
    for d, ds, fs in os.walk(os.path.join(base, top)):
        ds.sort(); r = os.path.relpath(d, base); yield './' + r
        links = [x for x in ds if os.path.islink(os.path.join(d, x))]; ds[:] = [x for x in ds if x not in links]
        for f in sorted(fs + links): yield f'./{r}/{f}'
def mode_of(p, name):
    s = os.lstat(p)
    if name == '.': return stat.S_IFDIR | 0o775
    if stat.S_ISLNK(s.st_mode): return stat.S_IFLNK | 0o755
    if stat.S_ISDIR(s.st_mode): return stat.S_IFDIR | 0o755
    return stat.S_IFREG | (0o755 if s.st_mode & 0o111 else 0o644)
def cpio(base, names, gid=80):                 # the old portable ASCII format, which macOS packages use
    o = io.BytesIO(); n = 0
    for i, name in enumerate(names, 1):
        p = os.path.join(base, name); s = os.lstat(p); m = mode_of(p, name)
        data = os.readlink(p).encode() if stat.S_ISLNK(m) else open(p, 'rb').read() if stat.S_ISREG(m) else b''
        b = name.encode() + b'\0'; o.write(b'070707' + b'%06o%06o%06o%06o%06o%06o%06o%011o%06o%011o' % (1, i, m, 0, gid, 2 if stat.S_ISDIR(m) else 1, 0, int(s.st_mtime), len(b), len(data)) + b + data); n += len(data)
    b = b'TRAILER!!!\0'; o.write(b'070707' + b'%06o%06o%06o%06o%06o%06o%06o%011o%06o%011o' % (0, 0, 0, 0, 0, 1, 0, 0, len(b), 0) + b)
    return gzip.compress(o.getvalue(), 9, mtime=0), n

def make_bom(base, names, gid=80):             # the receipt: every path with its mode, owner, size and checksum
    blocks = [b'']; add = lambda b: (blocks.append(b), len(blocks) - 1)[1]; u = struct.pack
    kids = {}
    for n in names[1:]: kids.setdefault(os.path.dirname(n), []).append(n)
    order = ['.']
    for n in order: order += sorted(kids.get(n, []))
    num = {n: i for i, n in enumerate(order, 1)}
    def rows():
        for n in order:
            p = os.path.join(base, n); s = os.lstat(p); m = mode_of(p, n); link = b''; crc = size = 0; kind = 2
            if stat.S_ISLNK(m): link = os.readlink(p).encode(); size = len(link); crc = int(subprocess.run(['cksum'], input=link, capture_output=True, check=True).stdout.split()[0]); link += b'\0'; kind = 3
            elif stat.S_ISREG(m): size = s.st_size; crc = int(subprocess.run(['cksum', p], capture_output=True, check=True).stdout.split()[0]); kind = 1
            info = add(u('>BBHHIIIIBII', kind, 1, 3, m, 0, gid, int(s.st_mtime), size, 1, crc, len(link)) + link)
            head = add(u('>II', num[n], info)); par = 0 if n == '.' else num[os.path.dirname(n)]
            yield head, add(u('>I', par) + os.path.basename(n).encode() + b'\0')
    info = add(u('>III', 1, len(names) + 1, 1) + b'\0' * 16)
    rs = list(rows()); chunks = [rs[i:i + 256] for i in range(0, len(rs), 256)]
    first = len(blocks); leaves = [add(u('>HHII', 1, len(c), first + i + 1 if i + 1 < len(chunks) else 0, first + i - 1 if i else 0) + b''.join(u('>II', *r) for r in c)) for i, c in enumerate(chunks)]
    top = leaves[0] if len(leaves) == 1 else add(u('>HHII', 0, len(leaves), 0, 0) + b''.join(u('>II', l, c[-1][1]) for l, c in zip(leaves, chunks)))
    tree = lambda child, count=0, size=4096: add(b'tree' + u('>IIIIB', 1, child, size, count, 0)); empty = lambda: add(u('>HHII', 1, 0, 0, 0))
    vs = [('BomInfo', info), ('Paths', tree(top, len(rs))), ('HLIndex', tree(empty())), ('VIndex', add(u('>IIIB', 1, tree(empty(), 0, 128), 0, 0))), ('Size64', tree(empty()))]
    var = u('>I', len(vs)) + b''.join(u('>IB', i, len(n)) + n.encode() for n, i in vs)
    at = 512 + len(var); table = u('>III', len(blocks), 0, 0)
    for b in blocks[1:]: table += u('>II', at, len(b)); at += len(b)
    table += b'\0' * 20
    return (b'BOMStore' + u('>IIIIII', 1, len(blocks) - 1, at, len(table), 512, len(var))).ljust(512, b'\0') + var + b''.join(blocks) + table

names = list(tree(root, APP)); payload, size = cpio(root, names)
bom = make_bom(root, names)
with tempfile.TemporaryDirectory() as t:
    s = os.path.join(t, 's'); os.mkdir(s)
    with open(f'{s}/preinstall', 'w') as f: f.write('#!/bin/sh\n# Close a running copy and clear the old app, so an update never mixes old and new files. Saved plans live elsewhere.\n/usr/bin/pkill -x "Lily Planner"\n/bin/sleep 1\n/bin/rm -rf "/Applications/Lily Planner.app"\nexit 0\n')
    os.chmod(f'{s}/preinstall', 0o755); scripts, _ = cpio(s, ['.', './preinstall'], 0)
kb = size // 1024 + 1
info = f'''<?xml version="1.0" encoding="utf-8"?>
<pkg-info overwrite-permissions="true" relocatable="false" identifier="{ID}" postinstall-action="none" version="{ver}" format-version="2" install-location="/Applications" auth="root">
    <payload numberOfFiles="{len(names)}" installKBytes="{kb}"/>
    <scripts><preinstall file="./preinstall"/></scripts>
</pkg-info>'''
page = lambda b: f'<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font:14px -apple-system,Helvetica,sans-serif;line-height:1.5">{b}</body></html>'.encode()
dist = f'''<?xml version="1.0" encoding="utf-8"?>
<installer-gui-script minSpecVersion="2">
    <title>Lily Planner</title>
    <options customize="never" require-scripts="false" rootVolumeOnly="true" hostArchitectures="arm64"/>
    <volume-check><allowed-os-versions><os-version min="13.0"/></allowed-os-versions></volume-check>
    <welcome file="welcome.html" mime-type="text/html"/>
    <conclusion file="done.html" mime-type="text/html"/>
    <choices-outline><line choice="default"><line choice="{ID}"/></line></choices-outline>
    <choice id="default"/>
    <choice id="{ID}" visible="false"><pkg-ref id="{ID}"/></choice>
    <pkg-ref id="{ID}" version="{ver}" onConclusion="none" installKBytes="{kb}">#planner.pkg</pkg-ref>
</installer-gui-script>'''
files = [('Distribution', dist.encode()), ('Resources', [('welcome.html', page(f'<p>This puts <b>Lily Planner</b> {escape(ver)} in your Applications folder.</p><p>Updating? Everything you have already entered stays.</p>')), ('done.html', page('<p><b>Lily Planner is ready.</b></p><p>Open it from your Applications folder or Launchpad. Drag it to the Dock to keep it close.</p>'))]),
         ('planner.pkg', [('PackageInfo', info.encode()), ('Bom', bom), ('Payload', payload), ('Scripts', scripts)])]

heap = io.BytesIO(); heap.write(b'\0' * 20); ids = iter(range(1, 99))
def node(name, v):
    i = next(ids)
    if isinstance(v, list): return f'<file id="{i}"><name>{name}</name><type>directory</type><mode>0755</mode><uid>0</uid><gid>0</gid>{"".join(node(*x) for x in v)}</file>'
    at = heap.tell(); heap.write(v); h = hashlib.sha1(v).hexdigest()
    return f'<file id="{i}"><name>{name}</name><type>file</type><mode>0644</mode><uid>0</uid><gid>0</gid><data><length>{len(v)}</length><offset>{at}</offset><size>{len(v)}</size><encoding style="application/octet-stream"/><archived-checksum style="sha1">{h}</archived-checksum><extracted-checksum style="sha1">{h}</extracted-checksum></data></file>'
body = ''.join(node(*f) for f in files)
toc = f'<?xml version="1.0" encoding="UTF-8"?>\n<xar><toc><creation-time>2026-01-01T00:00:00</creation-time><checksum style="sha1"><offset>0</offset><size>20</size></checksum>{body}</toc></xar>'.encode()
z = zlib.compress(toc, 9); heap.seek(0); heap.write(hashlib.sha1(z).digest())

with open(out, 'wb') as f: f.write(b'xar!' + struct.pack('>HHQQI', 28, 1, len(z), len(toc), 1)); f.write(z); f.write(heap.getvalue())
print(out, os.path.getsize(out) >> 20, 'MB,', len(names), 'items')
