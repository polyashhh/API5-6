const apiDataContainer = document.getElementById('apiDataContainer');
const resourceSelect = document.getElementById('resourceSelect');
const loadDataBtn = document.getElementById('loadDataBtn');
const clearDataBtn = document.getElementById('clearDataBtn');
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendMessageBtn = document.getElementById('sendMessageBtn');
const wsStatus = document.getElementById('wsStatus');
const wsConnectionStatus = document.getElementById('wsConnectionStatus');
const sseMessages = document.getElementById('sseMessages');
const connectSSEBtn = document.getElementById('connectSSEBtn');
const disconnectSSEBtn = document.getElementById('disconnectSSEBtn');
const sseStatus = document.getElementById('sseStatus');
const sseConnectionStatus = document.getElementById('sseConnectionStatus');
const apiStatus = document.getElementById('apiStatus');
const simulateErrorBtn = document.getElementById('simulateErrorBtn');
const notification = document.getElementById('notification');
const FAKE_API_URL = 'https://jsonplaceholder.typicode.com';
const WS_SERVER_URL = 'wss://echo.websocket.org'; 
let ws = null;
let sseInterval = null;
let sseConnected = false;
let isSimulatingError = false;
function showNotification(message, isError = false) {
    notification.textContent = message;
    notification.className = 'notification' + (isError ? ' error' : '');
    notification.classList.add('show');
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}
function showError(message) {
    console.error('Ошибка загрузки данных:', message);
    apiDataContainer.innerHTML = `
        <div class="message error">
            <strong>Ошибка:</strong> ${message}
        </div>
    `;
    apiStatus.textContent = 'Ошибка';
    apiStatus.className = 'status error';
    showNotification(`Ошибка загрузки: ${message}`, true);
}
async function fetchDataFromAPI() {
    const resource = resourceSelect.value;
    if (isSimulatingError) {
        showError('Имитация ошибки: Fake API недоступен');
        return;
    }
    try {
        loadDataBtn.innerHTML = '<span class="loader"></span> Загрузка...';
        loadDataBtn.disabled = true;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        const response = await fetch(`${FAKE_API_URL}/${resource}?_limit=5`, {
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (!response.ok) {
            throw new Error(`Ошибка HTTP: ${response.status}`);
        }
        const data = await response.json();
        displayData(data, resource);
        showNotification(`Данные "${resource}" успешно загружены`);
        apiStatus.textContent = 'Доступен';
        apiStatus.className = 'status connected';
    } catch (error) {
        let errorMessage = 'Не удалось загрузить данные';
        
        if (error.name === 'AbortError') {
            errorMessage = 'Превышено время ожидания запроса (10 секунд)';
        } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
            errorMessage = 'Проблемы с сетевым соединением или CORS политикой';
        } else {
            errorMessage = error.message;
        }
        showError(errorMessage);
    } finally {
        loadDataBtn.innerHTML = 'Загрузить';
        loadDataBtn.disabled = false;
    }
}
function displayData(data, resource) {
    apiDataContainer.innerHTML = '';
    if (data.length === 0) {
        apiDataContainer.innerHTML = '<p>Нет данных для отображения</p>';
        return;
    }
    data.forEach(item => {
        const element = document.createElement('div');
        if (resource === 'users') {
            element.className = 'user-item';
            element.innerHTML = `
                <div class="user-name">${item.name}</div>
                <div class="user-email">${item.email}</div>
                <div>Город: ${item.address?.city || 'Не указан'}</div>
            `;
        } else if (resource === 'posts') {
            element.className = 'post-item';
            element.innerHTML = `
                <div class="post-title">${item.title}</div>
                <div class="post-body">${item.body.substring(0, 80)}...</div>
            `;
        } else {
            element.className = 'user-item';
            element.innerHTML = `
                <div><strong>ID:</strong> ${item.id}</div>
                <div><strong>Название:</strong> ${item.title || item.name || 'Без названия'}</div>
            `;
        }
        apiDataContainer.appendChild(element);
    });
}
function initWebSocket() {
    try {
        ws = new WebSocket(WS_SERVER_URL);
        ws.onopen = () => {
            wsStatus.textContent = 'Подключено к серверу WebSocket';
            wsStatus.className = 'status connected';
            wsConnectionStatus.textContent = 'Подключен';
            wsConnectionStatus.className = 'status connected';
            messageInput.disabled = false;
            sendMessageBtn.disabled = false;
            messageInput.placeholder = 'Введите сообщение...';
            addChatMessage('system', 'Вы подключились к чату WebSocket');
            showNotification('WebSocket подключен');
        };
        ws.onmessage = (event) => {
            addChatMessage('server', event.data);
        };
        ws.onerror = (error) => {
            console.error('WebSocket ошибка:', error);
            wsStatus.textContent = 'Ошибка соединения WebSocket';
            wsStatus.className = 'status error';
            wsConnectionStatus.textContent = 'Ошибка';
            wsConnectionStatus.className = 'status error';
            addChatMessage('error', 'Ошибка соединения с сервером WebSocket');
        };
        ws.onclose = () => {
            wsStatus.textContent = 'Соединение WebSocket закрыто';
            wsStatus.className = 'status disconnected';
            wsConnectionStatus.textContent = 'Не подключен';
            wsConnectionStatus.className = 'status disconnected';
            messageInput.disabled = true;
            sendMessageBtn.disabled = true;
            messageInput.placeholder = 'Подключитесь к WebSocket...';
            setTimeout(initWebSocket, 5000);
        };
    } catch (error) {
        console.error('Ошибка инициализации WebSocket:', error);
        wsStatus.textContent = 'Ошибка инициализации WebSocket';
        wsStatus.className = 'status error';
        setTimeout(initWebSocket, 10000);
    }
}
function sendMessage() {
    const message = messageInput.value.trim();
    if (!message || !ws || ws.readyState !== WebSocket.OPEN) {
        return;
    }
    addChatMessage('user', message);
    ws.send(message);
    messageInput.value = '';
}
function addChatMessage(type, text) {
    const messageElement = document.createElement('div');
    messageElement.className = `message ${type}`;
    let sender = 'Вы';
    if (type === 'server') sender = 'Сервер';
    if (type === 'system') sender = 'Система';
    if (type === 'error') sender = 'Ошибка';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    messageElement.innerHTML = `<strong>${sender}:</strong> ${text} <span style="float: right; font-size: 12px; color: #95a5a6;">${time}</span>`;
    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}
function connectSSE() {
    if (sseConnected) return;
    sseStatus.innerHTML = '<span class="loader"></span> Подключение к SSE...';
    sseStatus.className = 'status';
    setTimeout(() => {
        sseConnected = true;
        sseStatus.textContent = 'Подключено к Server-Sent Events';
        sseStatus.className = 'status connected';
        sseConnectionStatus.textContent = 'Подключен';
        sseConnectionStatus.className = 'status connected';
        connectSSEBtn.disabled = true;
        disconnectSSEBtn.disabled = false;
        addSSEMessage('system', 'Подключено к Server-Sent Events. Вы будете получать обновления в реальном времени.');
        showNotification('Подключено к Server-Sent Events');
        sseInterval = setInterval(() => {
            const messages = [
                'Новый пост: "Введение в реальное время веб-технологий"',
                'Пользователь John Doe только что зарегистрировался',
                'Обновление системы: улучшена производительность',
                'Новый комментарий к посту "Fetch API vs AJAX"',
                'Запланировано техническое обслуживание на завтра в 3:00'
            ];
            const randomMessage = messages[Math.floor(Math.random() * messages.length)];
            addSSEMessage('server', randomMessage);
        }, 8000);
    }, 1500);
}
function disconnectSSE() {
    if (!sseConnected) return;
    sseConnected = false;
    clearInterval(sseInterval);
    sseStatus.textContent = 'Отключено от Server-Sent Events';
    sseStatus.className = 'status disconnected';
    sseConnectionStatus.textContent = 'Не подключен';
    sseConnectionStatus.className = 'status disconnected';
    connectSSEBtn.disabled = false;
    disconnectSSEBtn.disabled = true;
    addSSEMessage('system', 'Отключено от Server-Sent Events');
    showNotification('Отключено от Server-Sent Events', true);
}
function addSSEMessage(type, text) {
    const messageElement = document.createElement('div');
    messageElement.className = `message ${type}`;
    let sender = 'Система';
    if (type === 'server') sender = 'Сервер SSE';
    if (type === 'error') sender = 'Ошибка';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    messageElement.innerHTML = `<strong>${sender}:</strong> ${text} <span style="float: right; font-size: 12px; color: #95a5a6;">${time}</span>`;
    sseMessages.appendChild(messageElement);
    sseMessages.scrollTop = sseMessages.scrollHeight;
}
loadDataBtn.addEventListener('click', fetchDataFromAPI);
clearDataBtn.addEventListener('click', () => {
    apiDataContainer.innerHTML = '<p style="text-align: center; color: #7f8c8d; margin-top: 120px;">Данные появятся здесь после загрузки</p>';
    showNotification('Данные очищены');
});
sendMessageBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});
connectSSEBtn.addEventListener('click', connectSSE);
disconnectSSEBtn.addEventListener('click', disconnectSSE);
simulateErrorBtn.addEventListener('click', () => {
    isSimulatingError = !isSimulatingError;
    if (isSimulatingError) {
        simulateErrorBtn.textContent = 'Вернуть нормальную работу API';
        apiStatus.textContent = 'Симуляция ошибки';
        apiStatus.className = 'status error';
        apiDataContainer.innerHTML = `
            <div class="message error">
                <strong>Включена симуляция ошибки:</strong> Fake API временно недоступен
            </div>
        `;
        showNotification('Включена симуляция ошибок API', true);
    } else {
        simulateErrorBtn.textContent = 'Симулировать ошибку API';
        apiStatus.textContent = 'Доступен';
        apiStatus.className = 'status connected';
        apiDataContainer.innerHTML = '<p style="text-align: center; color: #7f8c8d; margin-top: 120px;">Данные появятся здесь после загрузки</p>';
        showNotification('Нормальная работа API восстановлена');
    }
});
initWebSocket();
connectSSE();