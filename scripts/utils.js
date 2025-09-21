class Utils {
    // Format valuta
    static formatCurrency(amount) {
        return new Intl.NumberFormat(CONFIG.LOCALE, {
            style: 'currency',
            currency: CONFIG.CURRENCY
        }).format(amount);
    }

    // Formatta data
    static formatDate(dateString, includeTime = true) {
        const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        };
        
        if (includeTime) {
            options.hour = '2-digit';
            options.minute = '2-digit';
        }
        
        return new Date(dateString).toLocaleDateString(CONFIG.DATE_FORMAT, options);
    }

    // Formatta IBAN
    static formatIBAN(iban) {
        if (!iban) return '';
        const cleanedIban = iban.replace(/\s/g, '').toUpperCase();
        const regex = /^([A-Z]{2})(\d{2})([A-Z]{1})(\d{5})(\d{5})(.{12})$/;
        const match = cleanedIban.match(regex);
        if (!match) {
            return cleanedIban; 
        }
        return `IT ${match[2]} ${match[3]} ${match[4]} ${match[5]} ${match[6]}`;
    }

    // Convalida IBAN
    static validateIban(iban) {
        // 2. Rimuovi tutti gli spazi bianchi per la validazione.
        const cleanIban = iban.trim().replace(/\s/g, '');

        // IBAN italiano: IT + 25 caratteri
        const italianIbanRegex = /^IT\d{2}[A-Z]\d{5}\d{5}\d{12}$/;
        if (!italianIbanRegex.test(cleanIban) || cleanIban.length !== 27) {
            return false;
        }
        return true;
    }
    
    // Formatta il tipo delle transazioni
    static getTransactionTypeName(type) {
        const types = {
            'TRANSFER': 'Bonifico',
            'DEPOSIT': 'Deposito',
            'WITHDRAWAL': 'Prelievo',
            'PAYMENT': 'Pagamento'
        };
        return types[type] || type;
    }

    // Recupera la status badge
    static getStatusBadgeClass(status) {
        const classes = {
            'COMPLETED': 'status-completed',
            'PENDING': 'status-pending',
            'FAILED': 'status-failed',
            'CANCELLED': 'status-cancelled',
            'ACTIVE': 'status-active',
            'INACTIVE': 'status-inactive'
        };
        return classes[status] || 'status-default';
    }

    // Mostra messaggi
    static showAlert(message, type = 'info', containerId = 'alert-container') {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        const alertClass = `alert-${type}`;
        const icon = this.getAlertIcon(type);
        
        container.innerHTML = `
            <div class="alert-custom ${alertClass}">
                <div class="d-flex align-items-center">
                    <i class="bi ${icon} me-2"></i>
                    <span>${message}</span>
                    <button type="button" class="btn-close ms-auto" onclick="this.parentElement.parentElement.remove()"></button>
                </div>
            </div>
        `;
        
        // Rimozione automatica dopo 5 secondi
        setTimeout(() => {
            const alert = container.querySelector('.alert-custom');
            if (alert) {
                alert.style.animation = 'fadeOut 0.3s';
                setTimeout(() => alert.remove(), 300);
            }
        }, 5000);
    }

    // Recupera icona corretta a seconda del tipo
    static getAlertIcon(type) {
        const icons = {
            'success': 'bi-check-circle-fill',
            'danger': 'bi-exclamation-triangle-fill',
            'warning': 'bi-exclamation-circle-fill',
            'info': 'bi-info-circle-fill'
        };
        return icons[type] || icons.info;
    }

    // Valida email
    static isValidEmail(email) {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(email);
    }

    // Verifica password strength
    static getPasswordStrength(password) {
        if (password.length < 8) return 'weak';
        if (password.length < 10) return 'medium';
        
        const hasUpper = /[A-Z]/.test(password);
        const hasLower = /[a-z]/.test(password);
        const hasNumber = /\d/.test(password);
        const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
        
        const strength = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
        
        if (strength < 3) return 'medium';
        return 'strong';
    }

    // Redirect to page
    static redirectTo(page, delay = 0) {
        if (delay > 0) {
            setTimeout(() => {
                window.location.href = page;
            }, delay);
        } else {
            window.location.href = page;
        }
    }
    
    // Cancella dato da localStorage
    static removeData(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (e) {
            console.error('Error removing data:', e);
            return false;
        }
    }

    // Cancella tutti i dati dell'utente
    static clearAllData() {
        const keys = [CONFIG.TOKEN_KEY, CONFIG.REFRESH_TOKEN_KEY, CONFIG.USER_KEY];
        keys.forEach(key => this.removeData(key));
    }

    // Mostra/nascondi password
    static togglePasswordVisibility(inputId, iconId) {
        const input = document.getElementById(inputId);
        const icon = document.getElementById(iconId);
        
        if (input.type === 'password') {
            input.type = 'text';
            icon.className = 'bi bi-eye';
        } else {
            input.type = 'password';
            icon.className = 'bi bi-eye-slash';
        }
    }

    // Gestione del caricamento
    static setLoading(elementId, isLoading, loadingText = 'Caricamento...') {
        const element = document.getElementById(elementId);
        if (!element) return;
        
        if (isLoading) {
            element.disabled = true;
            element.dataset.originalText = element.innerHTML;
            element.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${loadingText}`;
        } else {
            element.disabled = false;
            if (element.dataset.originalText) {
                element.innerHTML = element.dataset.originalText;
            }
        }
    }

    // Calculate age from date of birth
    static calculateAge(dateOfBirth) {
        const today = new Date();
        const birthDate = new Date(dateOfBirth);
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        
        return age;
    }
}