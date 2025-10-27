
    const { ipcRenderer } = require('electron');

    const taskInput = document.getElementById('taskInput');
    const deadlineInput = document.getElementById('deadlineInput');
    const addBtn = document.getElementById('addBtn');
    const tasksContainer = document.getElementById('tasksContainer');
    const clearBtn = document.getElementById('clearBtn');
    const totalCount = document.getElementById('totalCount');
    const activeCount = document.getElementById('activeCount');
    const completedCount = document.getElementById('completedCount');

    let tasks = [];

    // Load tasks when app starts
    async function loadTasks() {
      tasks = await ipcRenderer.invoke('get-tasks');
      renderTasks();
    }

    // Render all tasks to the UI
    function renderTasks() {
      tasksContainer.innerHTML = '';

      if (tasks.length === 0) {
        tasksContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">📭</div>
            <div>No tasks yet. Add one above!</div>
          </div>
        `;
        updateStats();
        return;
      }

      // Sort tasks: incomplete first, then by deadline
      const sortedTasks = [...tasks].sort((a, b) => {
        if (a.completed !== b.completed) {
          return a.completed ? 1 : -1;
        }
        return new Date(a.deadline) - new Date(b.deadline);
      });

      sortedTasks.forEach(task => {
        const taskElement = createTaskElement(task);
        tasksContainer.appendChild(taskElement);
      });

      updateStats();
    }

    // Create HTML element for a single task
    function createTaskElement(task) {
      const div = document.createElement('div');
      div.className = `task-item ${task.completed ? 'completed' : ''}`;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-checkbox';
      checkbox.checked = task.completed;
      checkbox.addEventListener('change', () => toggleTask(task.id));

      const content = document.createElement('div');
      content.className = 'task-content';

      const text = document.createElement('div');
      text.className = `task-text ${task.completed ? 'completed' : ''}`;
      text.textContent = task.text;

      const deadline = document.createElement('div');
      deadline.className = 'task-deadline';
      
      if (task.deadline) {
        const deadlineDate = new Date(task.deadline);
        const now = new Date();
        const isOverdue = deadlineDate < now && !task.completed;
        
        deadline.className = `task-deadline ${isOverdue ? 'overdue' : ''}`;
        deadline.textContent = `📅 ${formatDate(deadlineDate)}`;
        
        if (isOverdue) {
          deadline.textContent += ' ⚠️ OVERDUE';
        }
      } else {
        deadline.textContent = 'No deadline';
      }

      content.appendChild(text);
      content.appendChild(deadline);

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'delete-btn';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => removeTask(task.id));

      div.appendChild(checkbox);
      div.appendChild(content);
      div.appendChild(deleteBtn);

      return div;
    }

    // Format date for display
    function formatDate(date) {
      const options = { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric', 
        hour: '2-digit', 
        minute: '2-digit' 
      };
      return date.toLocaleDateString('en-US', options);
    }

    // Update statistics
    function updateStats() {
      const total = tasks.length;
      const active = tasks.filter(t => !t.completed).length;
      const completed = tasks.filter(t => t.completed).length;

      totalCount.textContent = total;
      activeCount.textContent = active;
      completedCount.textContent = completed;
    }

    // Add new task
    async function addTask() {
      const text = taskInput.value.trim();
      const deadline = deadlineInput.value;

      if (!text) {
        alert('Please enter a task!');
        return;
      }

      const newTask = await ipcRenderer.invoke('add-task', {
        text: text,
        deadline: deadline || null
      });

      tasks.push(newTask);
      renderTasks();

      // Clear inputs
      taskInput.value = '';
      deadlineInput.value = '';
      taskInput.focus();
    }

    // Remove task
    async function removeTask(taskId) {
      tasks = await ipcRenderer.invoke('remove-task', taskId);
      renderTasks();
    }

    // Toggle task completion
    async function toggleTask(taskId) {
      tasks = await ipcRenderer.invoke('toggle-task', taskId);
      renderTasks();
    }

    // Clear completed tasks
    async function clearCompleted() {
      if (tasks.filter(t => t.completed).length === 0) {
        alert('No completed tasks to clear!');
        return;
      }

      if (confirm('Clear all completed tasks?')) {
        tasks = await ipcRenderer.invoke('clear-completed');
        renderTasks();
      }
    }

    // Event listeners
    addBtn.addEventListener('click', addTask);
    clearBtn.addEventListener('click', clearCompleted);

    // Add task with Enter key
    taskInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        addTask();
      }
    });

    // Focus input when requested from tray
    ipcRenderer.on('focus-input', () => {
      taskInput.focus();
    });

    // Load tasks when app starts
    loadTasks();
