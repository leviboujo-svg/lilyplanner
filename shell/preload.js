// Gives the planner the few things it asks the desktop for, under the same names it already uses.
const { contextBridge, ipcRenderer } = require('electron');
const yes = async () => { };
contextBridge.exposeInMainWorld('claude', {
  use: async name => name === 'downloads' ? { save: async ({ filename, data }) => { if (!await ipcRenderer.invoke('save', filename, data)) throw new Error('cancelled'); } }
    : name === 'desktop' ? { app: { dock: { setIcon: yes, setBadge: t => ipcRenderer.invoke('badge', t) } }, os: { platform: async () => process.platform }, window: { setOptions: yes }, permissions: { request: async () => ({ notifications: 'granted' }) }, notification: { show: ({ body }) => ipcRenderer.invoke('notify', body) } } : null
});
