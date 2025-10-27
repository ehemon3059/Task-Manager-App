const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
const path = require('path');
const Store = require('electron-store');

// Initialize electron-store (this saves data permanently)
const store = new Store();

let mainWindow;
let tray;

// Create the main application window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 600,
    height: 700,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    icon: path.join(__dirname, 'icon.png')
  });

  // Load the HTML file
  mainWindow.loadFile('index.html');

  // When window is closed, hide it instead (keeps tray running)
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  // Open DevTools for debugging (optional)
  // mainWindow.webContents.openDevTools();
}

// Create system tray icon
function createTray() {
  // Create tray icon (16x16 or 32x32 pixels)
  const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
  tray = new Tray(icon.resize({ width: 16, height: 16 }));

  // Update tray tooltip with task count
  updateTrayTooltip();

  // Tray context menu
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show App',
      click: () => {
        mainWindow.show();
      }
    },
    {
      label: 'Add Task',
      click: () => {
        mainWindow.show();
        mainWindow.webContents.send('focus-input');
      }
    },
    {
      type: 'separator'
    },
    {
      label: 'Quit',
      click: () => {
        app.isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);

  // Click tray icon to show/hide window
  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
    }
  });
}

// Update tray tooltip with task count
function updateTrayTooltip() {
  const tasks = store.get('tasks', []);
  const activeCount = tasks.filter(task => !task.completed).length;
  tray.setToolTip(`Task Manager - ${activeCount} active tasks`);
}

// IPC Handlers (Communication between HTML and this main process)

// Get all tasks from storage
ipcMain.handle('get-tasks', () => {
  return store.get('tasks', []); // Returns empty array if no tasks
});

// Add new task
ipcMain.handle('add-task', (event, task) => {
  const tasks = store.get('tasks', []);
  
  // Add ID and creation timestamp
  const newTask = {
    id: Date.now(), // Unique ID based on timestamp
    text: task.text,
    deadline: task.deadline,
    completed: false,
    createdAt: new Date().toISOString()
  };
  
  tasks.push(newTask);
  store.set('tasks', tasks);
  
  updateTrayTooltip();
  return newTask;
});

// Remove task
ipcMain.handle('remove-task', (event, taskId) => {
  const tasks = store.get('tasks', []);
  const filteredTasks = tasks.filter(task => task.id !== taskId);
  
  store.set('tasks', filteredTasks);
  updateTrayTooltip();
  
  return filteredTasks;
});

// Toggle task completion
ipcMain.handle('toggle-task', (event, taskId) => {
  const tasks = store.get('tasks', []);
  const task = tasks.find(t => t.id === taskId);
  
  if (task) {
    task.completed = !task.completed;
    store.set('tasks', tasks);
    updateTrayTooltip();
  }
  
  return tasks;
});

// Clear all completed tasks
ipcMain.handle('clear-completed', () => {
  const tasks = store.get('tasks', []);
  const activeTasks = tasks.filter(task => !task.completed);
  
  store.set('tasks', activeTasks);
  updateTrayTooltip();
  
  return activeTasks;
});

// App lifecycle
app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // On macOS, apps typically stay open even when all windows are closed
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Prevent app from quitting when window is closed
app.on('before-quit', () => {
  app.isQuitting = true;
});