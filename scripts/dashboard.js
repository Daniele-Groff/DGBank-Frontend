class DashboardManager {
    constructor() {
        this.currentUser = null;
        this.userAccounts = [];
        this.userCards = [];
        this.currentSection = 'overview';
        this.selectedAccount = null;
        this.currentTransactionsPage = 0;
        this.totalTransactionsPages = 0;
    }

    async init() {
        // Controlla l'autenticazione
        if (!apiService.isAuthenticated()) {
            Utils.redirectTo('login.html');
            return;
        }

        // Carica i dati dell'utente
        this.currentUser = apiService.getCurrentUser();
        if (!this.currentUser) {
            Utils.redirectTo('login.html');
            return;
        }

        // Inizializza la UI
        this.initializeUI();

        // Carica dati iniziali
        await this.loadUserData();
        
        // Gestione eventi
        this.bindEvents();
    }

    initializeUI() {
        // Scrivi utente loggato
        const userName = document.getElementById('user-name');
        if (userName) {
            userName.textContent = this.currentUser.firstName;
        }
        
        // Scrivi ultimo accesso
        const lastAccess = document.getElementById('last-access');
        if (lastAccess) {
            lastAccess.textContent = new Date().toLocaleString('it-IT');
        }
    }

    async loadUserData(refreshSection = null) {

        // Mostra caricamento
        this.showLoadingState();
            
        // Carica account
        try{
            const accountsResponse = await apiService.getUserAccounts(this.currentUser.id);

            this.userAccounts = accountsResponse.accounts;
            
            // Aggiorna UI
            this.displayAccounts();
            this.updateStats(accountsResponse);
            
            // Carica transazioni recenti
            await this.loadRecentTransactions();
                    // Carica carte
            const cardsResponse = await apiService.getUserCards(this.currentUser.id);

            this.userCards = cardsResponse.cards;

            // Aggiorna la sezione corrente se specificato
            if (refreshSection) {
                this.loadSectionData(refreshSection);
            }

        } catch(error) {
            Utils.showAlert(error.message || 'Errore nel caricamento dei dati', 'danger');
        }

        this.hideLoadingState();
    }

    displayAccounts() {
        const accountsList = document.getElementById('accounts-list');
        if (!accountsList) return;
        
        if (this.userAccounts.length === 0) {
            accountsList.innerHTML = `
                <div class="text-center py-4">
                    <i class="bi bi-wallet2 text-muted" style="font-size: 3rem;"></i>
                    <p class="text-muted mt-2">Nessun conto attivo</p>
                    <button class="btn btn-primary-custom new-account-button">
                        Apri il tuo primo conto
                    </button>
                </div>
            `;
            return;
        }
        
        accountsList.innerHTML = this.userAccounts.map(account => this.renderAccountCard(account)).join('');
    }

    renderAccountCard(account) {
        return `
            <div class="account-card">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <p class="account-number">${Utils.formatIBAN(account.accountNumber)}</p>
                        <div class="balance-display">${Utils.formatCurrency(account.balance)}</div>
                    </div>
                    <div>
                        <span class="badge ${account.isActive ? 'bg-success' : 'bg-danger'}">
                            ${account.isActive ? 'Attivo' : 'Bloccato'}
                        </span>
                    </div>
                </div>
            </div>
        `;
    }

    async updateStats(data) {
        // Saldo totale
        const totalBalance = document.getElementById('total-balance');
        if (totalBalance) {
            totalBalance.textContent = Utils.formatCurrency(data.totalBalance || 0);
        }
 
        // Ingressi e uscite mensili
        let sinceLastMonth = new Date();
        sinceLastMonth.setMonth(sinceLastMonth.getMonth() - 1);
        sinceLastMonth.setHours(0, 0, 0);
        
        try {
            let monthlyIncomeAmount;
            const monthlyIncome = document.getElementById('monthly-income');
            if (monthlyIncome) {
                const response = await apiService.getUserIncomeSinceDate(this.currentUser.id, sinceLastMonth.toISOString());
                monthlyIncomeAmount = response.totalAmount;
                monthlyIncome.textContent = Utils.formatCurrency(monthlyIncomeAmount);
            }

            let monthlyExpensesAmount;
            const monthlyExpenses = document.getElementById('monthly-expenses');
            if (monthlyExpenses) {
                const response = await apiService.getUserExpensesSinceDate(this.currentUser.id, sinceLastMonth.toISOString());
                monthlyExpensesAmount = response.totalAmount;
                monthlyExpenses.textContent = Utils.formatCurrency(monthlyExpensesAmount);
            }

            // Bilancio mensile
            const monthlyBalance = document.getElementById('monthly-balance');
            if (monthlyBalance) {
                const balanceValue = monthlyIncomeAmount - monthlyExpensesAmount;
                let sign = '';
                monthlyBalance.classList.remove('positive-balance', 'negative-balance');

                if (balanceValue > 0) {
                    sign = '+';
                    monthlyBalance.classList.add('positive-balance');
                } else if (balanceValue < 0) {
                    sign = '-';
                    monthlyBalance.classList.add('negative-balance');
                } else {
                    sign = '+';
                }

                monthlyBalance.textContent = sign + Utils.formatCurrency(Math.abs(balanceValue));
            }
        } catch(error) {
            Utils.showAlert(error.message || 'Errore nel caricamento dei dati', 'danger');
        }
    }

    async loadRecentTransactions() {
        try {
            const response = await apiService.getRecentUserTransactions(this.currentUser.id, 5);
            this.displayRecentTransactions(response.transactions);
        } catch(error) {
            Utils.showAlert(error.message || 'Errore nel caricamento dei dati', 'danger');
        }
    }
    
    displayRecentTransactions(transactions) {
        const container = document.getElementById('recent-transactions');
        if (!container) return;
        
        if (transactions.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4">
                    <p class="text-muted">Nessuna transazione recente</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = transactions.map(t => this.renderTransactionItem(t)).join('');
    }

    renderTransactionItem(transaction) {
        const amountClass = this.getTransactionClass(transaction);
        const sign = this.getTransactionSign(transaction);
        
        return `
            <div class="transaction-item">
                <div class="transaction-info">
                    <div class="transaction-description">
                        ${transaction.description || Utils.getTransactionTypeName(transaction.type)}
                    </div>
                    <div class="transaction-date">
                        ${Utils.formatDate(transaction.timestamp)}
                    </div>
                </div>
                <div class="transaction-amount ${amountClass}">
                    ${sign}${Utils.formatCurrency(transaction.amount)}
                </div>
            </div>
        `;
    }

    /* Navigazione nelle sezioni */
    showSection(section) {
        // Nascondi tutte le sezioni
        document.querySelectorAll('.content-section').forEach(s => {
            s.classList.remove('active');
        });
        
        // Mostra sezione selezionata
        const sectionElement = document.getElementById(`${section}-section`);
        if (sectionElement) {
            sectionElement.classList.add('active');
        }
        
        // Aggiorna lo stato della sidebar
        document.querySelectorAll('.sidebar-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.section === section) {
                item.classList.add('active');
            }
        });
        
        this.currentSection = section;
        
        // Load section-specific data
        this.loadSectionData(section);
    }

    async loadSectionData(section) {
        switch(section) {
            case 'accounts':
                this.displayDetailedAccounts();
                break;
            case 'cards':
                this.displayCardsInformations();
                break;
            case 'transactions':
                await this.loadAllTransactions();
                break;
            case 'transfer':
                this.initTransferForm();
                break;
            case 'profile':
                this.displayProfile();
                break;
        }
    }

    // Sezionde degli account
    displayDetailedAccounts() {
        const container = document.getElementById('accounts-detail-list');
        if (!container) return;
        
        if (this.userAccounts.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <i class="bi bi-wallet2 text-muted" style="font-size: 4rem;"></i>
                    <h4 class="mt-3">Nessun conto attivo</h4>
                    <p class="text-muted">Apri il tuo primo conto per iniziare</p>
                    <button class="btn btn-primary-custom new-account-button">
                        <i class="bi bi-plus-circle me-2"></i>Apri Nuovo Conto
                    </button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = `
            <div class="row g-4">
                ${this.userAccounts.map(account => `
                    <div class="col-md-6">
                        <div class="card">
                            <div class="card-body">
                                <div class="d-flex justify-content-between align-items-start mb-3">
                                    <div>
                                        <p class="text-muted mb-0">IBAN: ${Utils.formatIBAN(account.accountNumber)}</p>
                                    </div>
                                    <span class="badge ${account.isActive ? 'bg-success' : 'bg-danger'}">
                                        ${account.isActive ? 'Attivo' : 'Bloccato'}
                                    </span>
                                </div>
                                <h3 class="mb-3">${Utils.formatCurrency(account.balance)}</h3>
                                <p class="text-muted small">
                                    <i class="bi bi-calendar me-1"></i>
                                    Aperto il ${Utils.formatDate(account.dateOpened, false)}
                                </p>
                                <div class="d-grid gap-2 d-md-flex">
                                    <button class="btn btn-primary-custom" data-account-id="${account.id}">
                                        <i class="bi bi-list-ul me-1"></i>Movimenti
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    displayCardsInformations() {
        const container = document.getElementById('cards-list');

        if (this.userCards.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <i class="bi bi-credit-card text-muted" style="font-size: 4rem;"></i>
                    <h4 class="mt-3">Nessuna carta attiva</h4>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="row g-4">
                ${this.userCards.map(card => `
                    <div class="col-md-6">
                        <div class="card">
                            <div class="card-body">
                                <div class="d-flex justify-content-between align-items-start mb-3">
                                    <div>
                                        <p class="text-muted mb-0">Numero: ${card.cardNumber}</p>
                                    </div>
                                    <span class="badge ${card.isActive ? 'bg-success' : 'bg-danger'}">
                                        ${card.isActive ? 'Attiva' : 'Bloccata'}
                                    </span>
                                </div>
                                <p class="text-muted small">
                                    <i class="bi bi-calendar me-1"></i>
                                    Data di scadenza: ${Utils.formatDate(card.expiryDate, false)}
                                </p>
                                <button class="btn btn-primary-custom" id="card-btn-${card.id}" data-card-id="${card.id}">
                                    ${card.isActive ? 'Blocca carta' : 'Sbocca carta'}
                                </button>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    async loadAllTransactions(page = 0) {
        const accountSelector = document.getElementById('account-filter');
        if (accountSelector) {
            accountSelector.innerHTML = '<option value="">Tutti i conti...</option>' +
                this.userAccounts.map(acc => {
                    const isSelected = this.selectedAccount && acc.id === this.selectedAccount.id;
                    const selectedAttribute = isSelected ? ' selected' : '';
                    return `<option value="${acc.id}"${selectedAttribute}>${Utils.formatCurrency(acc.balance)}</option>`
                }).join('');
        }

        // Caricamento delle transazioni
        const container = document.getElementById('transactions-list');
        if (!container) return;
        
        container.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';

        if (this.userAccounts.length > 0) {
            // Carica le transazioni dell'account selezionato, o di tutti gli account
            try {
                let response;
                if(this.selectedAccount) {
                    response = await apiService.getAccountTransactionsPaginated(this.selectedAccount.id, page, 10);
                } else {
                    response = await apiService.getUserTransactionsPaginated(this.currentUser.id, page, 10);
                }
                
                this.currentTransactionsPage = response.currentPage;
                this.totalTransactionsPages = response.totalPages;
                this.displayFullTransactions(response.transactions);
                this.displayPaginationControls();
            } catch(error) {
                Utils.showAlert(error.message || 'Errore nel caricamento dei dati', 'danger');
                container.innerHTML = '<div class="text-center text-danger">Errore nel caricamento</div>';
            }
        }
    }

    displayFullTransactions(transactions) {
        const container = document.getElementById('transactions-list');
        if (!container) return;
        
        if (transactions.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4">
                    <i class="bi bi-inbox text-muted" style="font-size: 3rem;"></i>
                    <p class="text-muted mt-2">Nessuna transazione trovata</p>
                </div>
            `;
            return;
        }
        
        const transactionsHtml = transactions.map(t => `
            <tr>
                <td>${Utils.formatDate(t.timestamp)}</td>
                <td>${t.description || 'N/A'}</td>
                <td><span class="badge bg-secondary">${Utils.getTransactionTypeName(t.type)}</span></td>
                <td class="transaction-amount ${this.getTransactionClass(t)}">
                    ${this.getTransactionSign(t)}${Utils.formatCurrency(t.amount)}
                </td>
                <td>
                    <span class="status-badge ${Utils.getStatusBadgeClass(t.status)}">
                        ${t.status}
                    </span>
                </td>
            </tr>
        `).join('');

        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-hover">
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Descrizione</th>
                            <th>Tipo</th>
                            <th>Importo</th>
                            <th>Stato</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${transactionsHtml}
                    </tbody>
                </table>
            </div>
        `;

    }

    displayPaginationControls() {
        const paginationContainer = document.getElementById('pagination-controls');
        if (!paginationContainer) return;
        // Svuota i controlli esistenti
        paginationContainer.innerHTML = '';

        if (this.totalTransactionsPages > 1) {
            const prevDisabled = this.currentTransactionsPage <= 0;
            const nextDisabled = this.currentTransactionsPage >= this.totalTransactionsPages - 1;

            const paginationHtml = `
                <nav>
                    <ul class="pagination justify-content-center mt-3">
                        <li class="page-item prev-page-item ${prevDisabled ? 'disabled' : ''}">
                            <a class="page-link" href="#" data-page="${this.currentTransactionsPage - 1}">Precedente</a>
                        </li>
                        <li class="page-item next-page-item ${nextDisabled ? 'disabled' : ''}">
                            <a class="page-link" href="#" data-page="${this.currentTransactionsPage + 1}">Successivo</a>
                        </li>
                    </ul>
                </nav>
                <div class="page-counter text-center mt-2 transactions-page-counter">
                    <small class="text-muted">Pagina ${this.currentTransactionsPage + 1} di ${this.totalTransactionsPages}</small>
                </div>
            `;

            paginationContainer.innerHTML = paginationHtml;

            // Aggiungi event listener ai pulsanti di paginazione
            paginationContainer.querySelectorAll('.page-link').forEach(link => {
                link.addEventListener('click', (event) => {
                    event.preventDefault();
                    const newPage = parseInt(event.target.dataset.page);
                    if (!isNaN(newPage)) {
                        this.loadAllTransactions(newPage);
                    }
                });
            });
        }
    }
    
    getTransactionClass(transaction) {
        let isIncoming = true;
        if(transaction.type === "WITHDRAWAL" || transaction.type === "PAYMENT") {
            isIncoming = false;
        } else if (transaction.type === "TRANSFER") {
            isIncoming = this.currentUser.fullName === transaction.recipient;
        }
        return isIncoming ? 'positive' : 'negative';
    }

    getTransactionSign(transaction) {
        let isIncoming = true;
        if(transaction.type === "WITHDRAWAL" || transaction.type === "PAYMENT") {
            isIncoming = false;
        } else if (transaction.type === "TRANSFER") {
            isIncoming = this.currentUser.fullName === transaction.recipient;
        }
        return isIncoming ? '+' : '-';
    }

    displayProfile() {
        const container = document.getElementById('profile-info');
        if (!container) return;
        
        container.innerHTML = `
            <div class="row">
                <div class="col-md-12 col-lg-6">
                    <h5>Informazioni Personali</h5>
                    <table class="table">
                        <tr>
                            <td><strong>Nome:</strong></td>
                            <td>${this.currentUser.firstName} ${this.currentUser.lastName}</td>
                        </tr>
                        <tr>
                            <td><strong>Email:</strong></td>
                            <td>${this.currentUser.email}</td>
                        </tr>
                        <tr>
                            <td><strong>Data di Nascita:</strong></td>
                            <td>${Utils.formatDate(this.currentUser.dateOfBirth, false)}</td>
                        </tr>
                        <tr>
                            <td><strong>Indirizzo:</strong></td>
                            <td>${this.currentUser.fullAddress}</td>
                        </tr>
                    </table>
                </div>
                <div class="col-md-12 col-lg-6">
                    <h5>Statistiche Account</h5>
                    <table class="table">
                        <tr>
                            <td><strong>Saldo Totale:</strong></td>
                            <td>${Utils.formatCurrency(
                                this.userAccounts.reduce((sum, acc) => sum + parseFloat(acc.balance), 0)
                            )}</td>
                        </tr>
                    </table>
                </div>
            </div>
        `;
    }

    async newUserAccount(button) {

        Utils.setLoading(button, true, 'Attendere...');
        try {
            const createAccountResponse = await apiService.createAccount(this.currentUser.id);
            await apiService.issueCard(createAccountResponse.account.id); 

            setTimeout(() => { 
                Utils.showAlert('Nuovo conto creato', 'success'); 
                this.loadUserData(this.currentSection);
                Utils.setLoading(button, false);
            }, 1500); 
        } catch(error) {
            Utils.showAlert(error.message || 'Errore imprevisto', 'danger');
            Utils.setLoading(button, false);
        } 
    }

    showTransferForm() {
        initTransferForm()
        this.showSection('transfer');
    }

    initTransferForm() {
        // Popola selettore "da account"
        const fromSelect = document.getElementById('from-account');
        if (fromSelect) {
            fromSelect.innerHTML = '<option value="">Seleziona conto...</option>' +
                this.userAccounts.map(acc =>
                    `<option value="${acc.id}">${Utils.formatCurrency(acc.balance)}</option>`
                ).join('');
        }
    }

    async startTransfer(event) {
        // Impedisci comportamento di default
        event.preventDefault(); 

        let success = false;
        let errorMessage; 
        Utils.setLoading('start-transfer-button', true, 'Esecuzione bonifico...');
        try {
            // Raccolta dati
            const fromAccountId = document.getElementById('from-account').value;
            const toAccountIban = document.getElementById('to-account-IBAN').value;
            const amount = parseFloat(document.getElementById('transfer-amount').value);
            const description = document.getElementById('transfer-description').value;

            // Controlla compilazione corretta dei campi
            if (!fromAccountId || !toAccountIban || toAccountIban.trim() === '' || isNaN(amount) || amount <= 0 ) {
                throw new Error('Per favore, compila tutti i campi.');
            }

            // Controlla IBAN
            if (!Utils.validateIban(toAccountIban)) {
                throw new Error('Attenzione: il formato dell\'IBAN è errato.');
            }

            // Seleziona l'account da cui trasferire
            const fromAccount = this.userAccounts.find(account => account.id.toString() === fromAccountId);

            // Controlla che il saldo sia sufficiente
            if (amount > fromAccount.balance) {
                throw new Error('Saldo insufficiente.');
            }

            // Esegui il trasferimento
            await apiService.transfer(
                fromAccountId,
                toAccountIban,
                amount,
                description
            );

            await this.loadUserData('transfer');
            success = true;

        } catch(error) {
            errorMessage = error.message;
        } finally {
            setTimeout(() => {
                document.getElementById('transfer-form').reset();
                Utils.setLoading('start-transfer-button', false);
                if (success) {
                    Utils.showAlert('Bonifico effettuato con successo.', 'success');
                } else{
                    Utils.showAlert(errorMessage, 'danger');
                }
                this.initTransferForm();
            }, 1000);
        }
    }

    async changeCardActiveStatus(cardId) {
        const card = this.userCards.find(c => c.id === cardId);
        if(!card) { return; }

        let success = false;
        Utils.setLoading(`card-btn-${cardId}`, true, 'Attendi...');
        try {
            if(card.isActive) {
                await apiService.blockCard(cardId);
                await this.loadUserData();
            } else {
                await apiService.activateCard(cardId);
                await this.loadUserData();
            }
            success = true;
        } catch(error) {
            Utils.showAlert(error.message || 'Operazione non riuscita', 'danger');
        } finally {
            setTimeout(() => {
                this.displayCardsInformations();
                Utils.setLoading(`card-btn-${cardId}`, false);
                if (success) {
                    Utils.showAlert(card.isActive ? 'Carta bloccata' : 'Carta sbloccata', 'success');
                }
            }, 1500);
        }
    }

    // Gestione eventi 
    bindEvents() {
        // Gestione della sidebar 
        document.querySelectorAll('.sidebar-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                if (section) {
                    this.showSection(section);
                }
            });
        });

        // Link rapido ai bonifici 
        const gotoTransfersBtn = document.getElementById('goto-transfers-button');
        if (gotoTransfersBtn) {
            gotoTransfersBtn.addEventListener('click', () => this.showTransferForm());
        }

        // Vai ai trasferimenti
        const gotoTransactions = document.getElementById('goto-transactions');
        if (gotoTransactions) {
            gotoTransactions.addEventListener('click', () => this.showSection('transactions'));
        }

        // Bottone transazioni da conto
        const accountDetailsContainer = document.getElementById('accounts-detail-list');
        if (accountDetailsContainer) {
            accountDetailsContainer.addEventListener('click', (e) => {
                const button = e.target.closest('[data-account-id]');
                if (button) {
                    const accountId = Number(button.dataset.accountId);
                    const account = this.userAccounts.find(acc => acc.id === accountId);

                    if(account){
                        this.selectedAccount = account;
                        this.showSection('transactions');

                    }
                }
            });
        }

        // Bottoni per nuovo conto
        const newAccountButtonOverview = document.getElementById('new-acc-btn-overview');
        const newAccountButtonAccounts = document.getElementById('new-acc-btn-accounts');
        newAccountButtonOverview.addEventListener('click', () => {
            if (newAccountButtonOverview) { this.newUserAccount('new-acc-btn-overview'); }
        });
        newAccountButtonAccounts.addEventListener('click', () => {
            if (newAccountButtonAccounts) { this.newUserAccount('new-acc-btn-accounts'); }
        });

        // Bottone per blocco carta
        const cardsListContainer = document.getElementById('cards-list');
        if (cardsListContainer) {
            cardsListContainer.addEventListener('click', (e) => {
                const button = e.target.closest('[data-card-id]');
                if (button) {
                    const cardId = Number(button.dataset.cardId);
                    this.changeCardActiveStatus(cardId);
                }
            });
        }

        // Selettore account in transazioni
        const transactionsAccountSelector = document.getElementById('account-filter')
        transactionsAccountSelector.addEventListener('change', (event) => {
            // Recupera l'ID dell'account selezionato dal valore dell'opzione
            const selectedAccountId = event.target.value;

            if (selectedAccountId === "") {
                this.selectedAccount = null;
            } else {
                this.selectedAccount = this.userAccounts.find(acc => acc.id.toString() === selectedAccountId);
            }
            this.loadUserData('transactions');
        });


        // Bottone bonifico
        const transferForm = document.getElementById('transfer-form');
        if (transferForm) {
            transferForm.addEventListener('submit', (e) => this.startTransfer(e));
        }

        // Logout
        const logoutBtn = document.getElementById('logout-button');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }

        // Toggle della sidebar (mobile)
        const sidebarToggle = document.getElementById('sidebar-toggle');
        if (sidebarToggle) {
            sidebarToggle.addEventListener('click', () => {
                document.getElementById('sidebar').classList.toggle('active');
            });
        }
    }  

    logout() {
        if (confirm('Sei sicuro di voler uscire?')) {
            apiService.logout();
            Utils.redirectTo('login.html');
        }
    }

    /* Utility */
    showLoadingState() {
        // aggiungi indicatori di caricamento alla UI
        const containers = ['accounts-list', 'recent-transactions'];
        containers.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
            }
        });
    }

    hideLoadingState() {
        // Lo stato di caricamento viene sostituito dal contenuto
    }

    async refreshData() {
        await this.loadUserData();
        Utils.showAlert('Dati aggiornati', 'success');
    }

}

// Inizializza quando il DOM è pronto
let dashboardManager;
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('dashboard.html')) {
        dashboardManager = new DashboardManager();
        dashboardManager.init();
    }
});