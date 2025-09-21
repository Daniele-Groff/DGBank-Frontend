class ApiService {
    constructor() {
        this.baseURL = CONFIG.API_BASE_URL;
        this.token = localStorage.getItem(CONFIG.TOKEN_KEY);
        this.refreshToken = localStorage.getItem(CONFIG.REFRESH_TOKEN_KEY);
    }

    // Metodo per restituire gli header
    getHeaders(includeAuth = true) {
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (includeAuth && this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        
        return headers;
    }

    // Gestisci response
    async handleResponse(response) {
        // Tenta di recuperare il JSON
        let data;
        try {
            data = await response.json();
        } catch (e) {
            // Gestisci errori di parsing JSON
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            // La risposta è ok ma il corpo JSON non è valido
            data = {};
        }
        
        // Gestisci errori
        if (!response.ok) {
            throw new Error(data.message || `Error: ${response.status}`);
        }
        
        return data;
    }

    // Metodo request generico
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            ...options,
            headers: this.getHeaders(options.includeAuth !== false)
        };

        // Primo tentativo di fetch
        let response = await fetch(url, config);

        // In caso di 401, se c'è un token, tenta il refresh
        if(response.status === 401 && this.token) {
            const refreshed = await this.refreshAccessToken();
            if (refreshed) {
                // Riprova la richiesta con il nuovo token
                config.headers = this.getHeaders(true);
                response = await fetch(url, config);
            } else {
                // Il refresh è fallito, la sessione è scaduta
                this.logout();
                Utils.redirectTo('login.html');
                throw new Error('Sessione scaduta.');
            }
        }

        // Gestisci response ed eventuali errori
        let result = await this.handleResponse(response);

        return result;
    }

    // Metodi semplificare la sintassi
    async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }
    
    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }
    
    async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async register(userData) {
        const response = await this.post('/auth/register', userData);

        this.token = response.token;
        this.refreshToken = response.refreshToken;
        localStorage.setItem(CONFIG.TOKEN_KEY, response.token);
        localStorage.setItem(CONFIG.REFRESH_TOKEN_KEY, response.refreshToken);
        localStorage.setItem(CONFIG.USER_KEY, JSON.stringify(response.user));

        return response;
    }

    // Aggiorna token
    async refreshAccessToken() {
        if (!this.refreshToken) return false;
        
        try {
            const response = await this.post('/auth/refresh-token', {
                refreshToken: this.refreshToken });
                
            if (response.success) {
                this.token = response.token;
                localStorage.setItem(CONFIG.TOKEN_KEY, response.token);
                return true;
            }
        } catch {
            return false;
        }
    }

    // Valida token
    async validateToken() {
        if (!this.token) return false;
        
        try {
            const response = await this.post('/auth/validate-token', {
                token: this.token
            });
            return response.valid;
        } catch {
            return false;
        }
    }
    
    // Per utente
    getCurrentUser() {
        const userStr = localStorage.getItem(CONFIG.USER_KEY);
        return userStr ? JSON.parse(userStr) : null;
    }
    
    isAuthenticated() {
        return !!this.token;
    }

    // Autenticazione login
     async login(email, password) {
        const response = await this.post('/auth/login', { email, password });

        this.token = response.token;
        this.refreshToken = response.refreshToken;
        localStorage.setItem(CONFIG.TOKEN_KEY, response.token);
        localStorage.setItem(CONFIG.REFRESH_TOKEN_KEY, response.refreshToken);
        localStorage.setItem(CONFIG.USER_KEY, JSON.stringify(response.user));

        return response;
    }

    // Logout - elimina i token
    logout() {
        this.token = null;
        this.refreshToken = null;
        Utils.clearAllData();
    }

    // API account
    async createAccount(userId) {
        return this.post('/accounts/create', { userId });
    }
    
    async getAccount(accountId) {
        return this.get(`/accounts/${accountId}`);
    }
    
    async getAccountBalance(accountId) {
        return this.get(`/accounts/${accountId}/balance`);
    }
    
    async freezeAccount(accountId) {
            return this.put(`/accounts/${accountId}/freeze`);
    }
    
    async unfreezeAccount(accountId) {
        return this.put(`/accounts/${accountId}/unfreeze`);
    }
    
    async getUserAccounts(userId) {
        return this.get(`/accounts/user/${userId}`);
    }
    
    // API Carte
    async issueCard(accountId) {
        return this.post('/cards/issue', { accountId });
    }

    async getCard(cardId) {
        return this.get(`/cards/${cardId}`);
    }

    async getUserCards(userId) {
        return this.get(`/cards/user/${userId}`); 
    }

    async getAccountCards(accountId) {
        return this.get(`/cards/account/${accountId}`);
    }

    async blockCard(cardId) { 
        return this.put(`/cards/${cardId}/block`);
    }

    async activateCard(cardId) {
        return this.put(`/cards/${cardId}/activate`); 
    }

    // API Transazioni
    async createDeposit(accountId, amount, description) {
        const response = await this.post('/transactions/deposit', {
            accountId,
            amount,
            description
        });
        return response;
    }
    
    async createWithdrawal(accountId, amount, description) {
        const response = await this.post('/transactions/withdraw', {
            accountId,
            amount,
            description
        });
        return response;
    }

    async transfer(fromAccountId, toAccountIban, amount, description) {
        const response = await this.post('/transactions/transfer', {
            fromAccountId,
            toAccountIban,
            amount,
            description
        });
        return response;
    }

    async getAccountTransactions(accountId) {
        return this.get(`/transactions/account/${accountId}`);
    }
    
    async getAccountTransactionsPaginated(accountId, page = 0, size = 10) {
        return this.get(`/transactions/account/${accountId}/paginated?page=${page}&size=${size}`);
    }
    
    async getAccountRecentTransactions(accountId, limit = 10) {
        return this.get(`/transactions/account/${accountId}/recent?limit=${limit}`);
    }
    
    async getTransaction(transactionId) {
        return this.get(`/transactions/${transactionId}`);
    }
    
    async cancelTransaction(transactionId) {
        return this.post(`/transactions/${transactionId}/cancel`);
    }

    async getUserTransactionsPaginated(userId, page = 0, size = 10) {
        return this.get(`/transactions/user/${userId}/paginated?page=${page}&size=${size}`)
    }

    async getRecentUserTransactions(userId, limit = 10) {
        return this.get(`/transactions/user/${userId}/recent?limit=${limit}`)
    }
    
    async getUserIncomeSinceDate(userId, sinceDate) {
        return this.get(`/transactions/user/${userId}/incomes-since?sinceDate=${sinceDate}`)
    }

    async getUserExpensesSinceDate(userId, sinceDate) {
        return this.get(`/transactions/user/${userId}/expenses-since?sinceDate=${sinceDate}`)
    }
}

// Istanza ApiService globale
const apiService = new ApiService();