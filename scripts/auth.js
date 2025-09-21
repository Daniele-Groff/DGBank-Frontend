class AuthManager {
    constructor() {
        this.currentStep = 1;
        this.totalSteps = 4;
        this.formData = {};
    }

    // Inizializza le pagine di autenticazione
    init() {
        const page = window.location.pathname.split('/').pop();
        
        switch(page) {
            case 'login.html':
                this.initLogin();
                break;
            case 'register.html':
                this.initRegister();
                break;
        }
        
        // Controlla se l'utente è già autenticato
        if (apiService.isAuthenticated() && (page === 'login.html' || page === 'register.html')) {
            Utils.redirectTo('dashboard.html');
        }
    }

    // Login
    initLogin() {
        const loginForm = document.getElementById('login-form');
        if (!loginForm) return;

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleLogin();
        });

        // Toggle per mostrare la password
        const toggleBtn = document.getElementById('password-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                Utils.togglePasswordVisibility('password', 'password-toggle-icon');
            });
        }
    }

    // Gestione dell'autenticazione
    async handleLogin() {
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        if (!email || !password) {
            Utils.showAlert('Inserisci email e password', 'warning');
            return;
        }

        if (!Utils.isValidEmail(email)) {
            Utils.showAlert('Inserisci un indirizzo email valido', 'warning');
            return;
        }

        Utils.setLoading('login-button', true, 'Accesso in corso...');

        try {
            const response = await apiService.login(email, password);
            
            Utils.showAlert('Login effettuato con successo!', 'success');
            setTimeout(() => {
                window.location.href = 'dashboard.html';
            }, 1500);
        } catch(error) {
            Utils.showAlert(error.message || 'Credenziali non valide', 'danger');
            Utils.setLoading('login-button', false);
        }
    }

    // Registrazione
    initRegister() {
        const registerForm = document.getElementById('register-form');
        if (!registerForm) return;

        // Navigazone a step
        this.initStepNavigation();

        // Indicatore password strength
        const passwordInput = document.getElementById('password');
        if (passwordInput) {
            passwordInput.addEventListener('input', (e) => {
                this.updatePasswordStrength(e.target.value);
            });
        }

        // Inoltro form
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleRegister();
        });

        // Validazione real-time
        this.initRealTimeValidation();
    }

    initStepNavigation() {
        document.querySelectorAll('[data-step-next]').forEach(btn => {
            btn.addEventListener('click', () => {
                const step = parseInt(btn.dataset.stepNext);
                if (this.validateStep(step)) {
                    this.nextStep(step);
                }
            });
        });

        document.querySelectorAll('[data-step-prev]').forEach(btn => {
            btn.addEventListener('click', () => {
                const step = parseInt(btn.dataset.stepPrev);
                this.previousStep(step);
            });
        });
    }

    nextStep(step) {
        // Nascondi step corrente
        document.getElementById(`step${step}`).classList.remove('active');
        // Mostra step successivo
        document.getElementById(`step${step + 1}`).classList.add('active');
        
        // Aggiorna indicatori
        document.getElementById(`step${step}-indicator`).classList.remove('active');
        document.getElementById(`step${step}-indicator`).classList.add('completed');
        document.getElementById(`step${step + 1}-indicator`).classList.add('active');
        
        this.currentStep = step + 1;
        window.scrollTo(0, 0);
    }

    previousStep(step) {
        // Nascondi step corrente
        document.getElementById(`step${step}`).classList.remove('active');
        // Mostra step precedente
        document.getElementById(`step${step - 1}`).classList.add('active');
        
        // Update indicators
        document.getElementById(`step${step}-indicator`).classList.remove('active');
        document.getElementById(`step${step - 1}-indicator`).classList.remove('completed');
        document.getElementById(`step${step - 1}-indicator`).classList.add('active');
        
        this.currentStep = step - 1;
        window.scrollTo(0, 0);
    }

    validateStep(step) {
        let isValid = true;
        const alertContainer = document.getElementById('alert-container');
        alertContainer.innerHTML = '';

        switch(step) {
            case 1:
                // Convalida i dati di account
                const email = document.getElementById('email').value;
                const password = document.getElementById('password').value;
                const confirmPassword = document.getElementById('confirm-password').value;

                if (!Utils.isValidEmail(email)) {
                    Utils.showAlert('Email non valida', 'danger');
                    isValid = false;
                } else if (password.length < 8) {
                    Utils.showAlert('La password deve essere di almeno 8 caratteri', 'danger');
                    isValid = false;
                } else if (password !== confirmPassword) {
                    Utils.showAlert('Le password non corrispondono', 'danger');
                    isValid = false;
                }
                break;
            
            case 2:
                // Convalida dati personali
                const firstName = document.getElementById('first-name').value;
                const lastName = document.getElementById('last-name').value;
                const dateOfBirth = document.getElementById('date-of-birth').value;
                const phoneNumber = document.getElementById('phone-number').value;
                
                if (!firstName || !lastName) {
                    Utils.showAlert('Nome e cognome sono obbligatori', 'danger');
                    isValid = false;
                } else if (!dateOfBirth) {
                    Utils.showAlert('La data di nascita è obbligatoria', 'danger');
                    isValid = false;
                } else if (Utils.calculateAge(dateOfBirth) < 18) {
                    Utils.showAlert('Devi essere maggiorenne per aprire un conto', 'danger');
                    isValid = false;
                } else if (!phoneNumber) {
                    Utils.showAlert('Il numero di telefono è obbligatorio', 'danger');
                    isValid = false;
                }
                break;
                
            case 3:
                // Validate document
                const documentType = document.getElementById('document-type').value;
                const documentNumber = document.getElementById('document-number').value;
                const documentExpiry = document.getElementById('document-expiry').value;
                const documentIssuer = document.getElementById('document-issuer').value;
                
                if (!documentType || !documentNumber || !documentExpiry || !documentIssuer) {
                    Utils.showAlert('Tutti i campi del documento sono obbligatori', 'danger');
                    isValid = false;
                } else if (new Date(documentExpiry) < new Date()) {
                    Utils.showAlert('Il documento è scaduto', 'danger');
                    isValid = false;
                }
                break;
                
            case 4:
                // Validate address
                const street = document.getElementById('street').value;
                const city = document.getElementById('city').value;
                const postalCode = document.getElementById('postal-code').value;
                const province = document.getElementById('province').value;
                const country = document.getElementById('country').value;
                
                if (!street || !city || !postalCode || !province || !country) {
                    Utils.showAlert('Tutti i campi dell\'indirizzo sono obbligatori', 'danger');
                    isValid = false;
                } else if (postalCode.length !== 5 || !/^\d+$/.test(postalCode)) {
                    Utils.showAlert('Il CAP deve essere di 5 cifre', 'danger');
                    isValid = false;
                } else if (province.length !== 2) {
                    Utils.showAlert('La provincia deve essere di 2 lettere', 'danger');
                    isValid = false;
                } 
                break;
        }

        return isValid;
    }

    updatePasswordStrength(password) {
        const strengthBar = document.getElementById('password-strength');
        if (!strengthBar) return;
        
        const strength = Utils.getPasswordStrength(password);
        
        strengthBar.className = 'password-strength';
        switch(strength) {
            case 'weak':
                strengthBar.classList.add('strength-weak');
                break;
            case 'medium':
                strengthBar.classList.add('strength-medium');
                break;
            case 'strong':
                strengthBar.classList.add('strength-strong');
                break;
        }
    }

    async handleRegister() {
        // Recupera dati dal form
        const formData = {
            email: document.getElementById('email').value,
            password: document.getElementById('password').value,
            firstName: document.getElementById('first-name').value,
            lastName: document.getElementById('last-name').value,
            dateOfBirth: document.getElementById('date-of-birth').value,
            phoneNumber: document.getElementById('phone-number').value,
            documentType: document.getElementById('document-type').value,
            documentNumber: document.getElementById('document-number').value,
            documentExpiry: document.getElementById('document-expiry').value,
            documentIssuer: document.getElementById('document-issuer').value,
            street: document.getElementById('street').value,
            city: document.getElementById('city').value,
            postalCode: document.getElementById('postal-code').value,
            province: document.getElementById('province').value.toUpperCase(),
            country: document.getElementById('country').value
        };

        Utils.setLoading('submit-button', true, 'Registrazione in corso...');

        try {
            const userResponse = await apiService.register(formData);
            const accountResponse = await apiService.createAccount(userResponse.user.id);
            await apiService.issueCard(accountResponse.account.id);

            Utils.showAlert('Registrazione completata con successo! Reindirizzamento...', 'success');
            setTimeout(() => { window.location.href = 'dashboard.html'; 
                Utils.setLoading('submit-button', false);
            }, 2000);
        } catch(error) {
            Utils.showAlert(error.message || 'Errore durante la registrazione', 'danger');
            Utils.setLoading('submit-button', false);
        }
    }

    initRealTimeValidation() {

        // Conferma password
        const confirmPasswordInput = document.getElementById('confirm-password');
        if (confirmPasswordInput) {
            confirmPasswordInput.addEventListener('input', () => {
                const password = document.getElementById('password').value;
                const confirmPassword = confirmPasswordInput.value;
                const feedback = document.getElementById('confirm-password-feedback');
                
                if (feedback && confirmPassword) {
                    if (password === confirmPassword) {
                        feedback.innerHTML = '<span class="text-success"><i class="bi bi-check-circle"></i> Password corrispondenti</span>';
                    } else {
                        feedback.innerHTML = '<span class="text-danger"><i class="bi bi-x-circle"></i> Password non corrispondenti</span>';
                    }
                }
            });
        }
    }
}

// Inizializza quando il DOM è pronto
document.addEventListener('DOMContentLoaded', () => {
    const authManager = new AuthManager();
    authManager.init();
});
