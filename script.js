const elements = {
    loginBtn: document.getElementById('loginBtn'),
    registerBtn: document.getElementById('registerBtn'),
    loginModal: document.getElementById('loginModal'),
    registerModal: document.getElementById('registerModal'),
    detailsModal: document.getElementById('detailsModal'),
    purchaseModal: document.getElementById('purchaseModal'),
    closeButtons: document.querySelectorAll('.close'),
    calculateBtn: document.getElementById('calculateBtn'),
    purchaseBtn: document.getElementById('purchaseBtn'),
    confirmPurchaseBtn: document.getElementById('confirmPurchaseBtn'),
    loginForm: document.getElementById('loginForm'),
    registerForm: document.getElementById('registerForm'),
    creditsGrid: document.getElementById('creditsGrid'),
    creditDetailsContent: document.getElementById('creditDetailsContent'),
    purchaseContent: document.getElementById('purchaseContent'),
    calcType: document.getElementById('calcType'),
    personalInputs: document.getElementById('personalInputs'),
    factoryInputs: document.getElementById('factoryInputs'),
    emissionResult: document.getElementById('emissionResult'),
    creditResult: document.getElementById('creditResult'),
    result: document.getElementById('result'),
    energy: document.getElementById('energy'),
    travel: document.getElementById('travel'),
    fuel: document.getElementById('fuel'),
    householdSize: document.getElementById('householdSize'),
    region: document.getElementById('region'),
    factoryEnergy: document.getElementById('factoryEnergy'),
    factoryFuel: document.getElementById('factoryFuel'),
    industryType: document.getElementById('industryType'),
    productionOutput: document.getElementById('productionOutput'),
    efficiencyFactor: document.getElementById('efficiencyFactor')
};

let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
let currentPurchaseCredit = null;
let selectedPaymentMethod = 'credit-card';

const carbonCredits = [
    {
        id: 1,
        title: "Amazon Rainforest",
        description: "Support reforestation efforts in the Brazilian Amazon to sequester carbon.",
        type: "Reforestation",
        location: "Brazil",
        price: 15.50,
        impact: "1 ton CO₂ sequestered per credit"
    },
    {
        id: 2,
        title: "North Sea Wind",
        description: "Fund wind energy projects in the North Sea to reduce fossil fuel reliance.",
        type: "Wind Energy",
        location: "Netherlands",
        price: 18.75,
        impact: "1 ton CO₂ avoided per credit"
    },
    {
        id: 3,
        title: "Sahel Solar",
        description: "Promote solar energy adoption in Sahel communities for clean power.",
        type: "Solar Power",
        location: "Senegal",
        price: 12.25,
        impact: "1 ton CO₂ avoided per credit"
    },
    {
        id: 4,
        title: "Industrial Methane Capture",
        description: "Capture methane emissions from industrial processes to reduce greenhouse gases.",
        type: "Industrial",
        location: "USA",
        price: 20.00,
        impact: "1 ton CO₂ equivalent avoided per credit"
    }
];

const emissionFactors = {
    personal: {
        energy: {
            US: 0.408, // kg CO₂/kWh (EPA 2023, US grid average)
            EU: 0.276, // kg CO₂/kWh (EEA 2023, EU grid average)
            Asia: 0.650, // kg CO₂/kWh (IEA 2023, Asia average)
            Global: 0.475 // kg CO₂/kWh (global average)
        },
        travel: {
            Gasoline: 0.404, // kg CO₂/mile (EPA, 8.89 kg CO₂/gallon, 22 mpg)
            Diesel: 0.456, // kg CO₂/mile (EPA, 10.16 kg CO₂/gallon, 22 mpg)
            Electric: 0.095, // kg CO₂/mile (EPA, adjusted for grid)
            Hybrid: 0.242 // kg CO₂/mile (EPA, 5.33 kg CO₂/gallon, 22 mpg)
        },
        householdAdjustment: 0.85 // Per person scaling factor
    },
    factory: {
        fuel: {
            Coal: 0.990, // tons CO₂/MWh (IPCC, bituminous coal)
            'Natural Gas': 0.404, // tons CO₂/MWh (IPCC, combined cycle)
            Electricity: 0.475, // tons CO₂/MWh (global grid average)
            Renewable: 0.030 // tons CO₂/MWh (IPCC, lifecycle emissions)
        },
        industry: {
            Manufacturing: 1.0,
            Chemical: 1.8, // Higher due to process emissions
            'Food Processing': 0.7, // Lower due to less intensive processes
            Other: 1.3 // General industrial average
        }
    }
};

let users = JSON.parse(localStorage.getItem('carbonCreditUsers')) || [
    { id: 1, name: "Demo User", email: "demo@example.com", password: "password123" }
];

// Debounce function to limit calculation frequency
const debounce = (func, delay) => {
    let timeoutId;
    return (...args) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => func(...args), delay);
    };
};

document.addEventListener('DOMContentLoaded', () => {
    loadCarbonCredits();
    updateUI();
    setupEventListeners();
});

function setupEventListeners() {
    elements.loginBtn.addEventListener('click', handleAuthButtonClick);
    elements.registerBtn.addEventListener('click', () => openModal(elements.registerModal));
    elements.calculateBtn.addEventListener('click', debounce(calculateFootprint, 300));
    elements.purchaseBtn.addEventListener('click', handlePurchase);
    elements.confirmPurchaseBtn.addEventListener('click', confirmPurchase);
    elements.loginForm.addEventListener('submit', handleLogin);
    elements.registerForm.addEventListener('submit', handleRegister);
    
    elements.closeButtons.forEach(button => {
        button.addEventListener('click', () => closeModal(button.closest('.modal')));
    });
    
    window.addEventListener('click', (event) => {
        if (event.target.classList.contains('modal')) closeModal(event.target);
    });

    elements.calcType.addEventListener('change', () => {
        elements.personalInputs.style.display = elements.calcType.value === 'personal' ? 'block' : 'none';
        elements.factoryInputs.style.display = elements.calcType.value === 'factory' ? 'block' : 'none';
        elements.result.style.display = 'none';
    });

    [elements.energy, elements.travel, elements.householdSize, elements.factoryEnergy, elements.productionOutput, elements.efficiencyFactor].forEach(input => {
        input.addEventListener('input', debounce(validateInput, 200));
    });

    setupNavLinks();
}

function validateInput(event) {
    const input = event.target;
    const value = parseFloat(input.value);
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);

    if (isNaN(value) || value < min || value > max) {
        input.classList.add('invalid');
        input.title = `Value must be between ${min} and ${max}`;
    } else {
        input.classList.remove('invalid');
        input.title = '';
    }
}

function setupNavLinks() {
    const navLinks = document.querySelectorAll('.nav-links a');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('href').substring(1);
            if (targetId === 'home') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                const targetSection = document.getElementById(targetId);
                if (targetSection) targetSection.scrollIntoView({ behavior: 'smooth' });
            }
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });

    const sections = document.querySelectorAll('section[id]');
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const sectionId = entry.target.id;
                navLinks.forEach(link => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === `#${sectionId}`) link.classList.add('active');
                });
            }
        });
        if (window.scrollY < 100) {
            navLinks.forEach(link => {
                link.classList.remove('active');
                if (link.getAttribute('href') === '#home') link.classList.add('active');
            });
        }
    }, { threshold: 0.5, rootMargin: '-80px 0px 0px 0px' });

    sections.forEach(section => {
        if (section.id) observer.observe(section);
    });
}

function openModal(modal) {
    if (modal) modal.style.display = 'block';
}

function closeModal(modal) {
    if (modal) modal.style.display = 'none';
}

function handleAuthButtonClick() {
    if (currentUser) {
        handleLogout();
    } else {
        openModal(elements.loginModal);
    }
}

function updateUI() {
    elements.loginBtn.textContent = currentUser ? 'Logout' : 'Login';
    elements.registerBtn.style.display = currentUser ? 'none' : 'block';
}

function handleLogin(e) {
    e.preventDefault();
    const email = elements.loginForm.querySelector('#loginEmail').value;
    const password = elements.loginForm.querySelector('#loginPassword').value;
    
    if (!email || !password) {
        alert('Please enter both email and password');
        return;
    }
    
    const user = users.find(u => u.email === email && u.password === password);
    
    if (user) {
        currentUser = { id: user.id, name: user.name, email: user.email };
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        alert('Login successful!');
        closeModal(elements.loginModal);
        updateUI();
        elements.loginForm.reset();
    } else {
        alert('Invalid credentials');
    }
}

function handleRegister(e) {
    e.preventDefault();
    const name = elements.registerForm.querySelector('#registerName').value;
    const email = elements.registerForm.querySelector('#registerEmail').value;
    const password = elements.registerForm.querySelector('#registerPassword').value;
    const confirmPassword = elements.registerForm.querySelector('#confirmPassword').value;
    
    if (!name || !email || !password || !confirmPassword) {
        alert('Please fill all fields');
        return;
    }
    
    if (password !== confirmPassword) {
        alert('Passwords do not match');
        return;
    }
    
    if (users.find(u => u.email === email)) {
        alert('Email already exists');
        return;
    }
    
    const newUser = { id: users.length + 1, name, email, password };
    users.push(newUser);
    localStorage.setItem('carbonCreditUsers', JSON.stringify(users));
    alert('Registration successful! Please login.');
    closeModal(elements.registerModal);
    elements.registerForm.reset();
    openModal(elements.loginModal);
}

function handleLogout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    alert('Logged out successfully');
    updateUI();
}

function calculateFootprint() {
    const type = elements.calcType.value;
    let yearlyEmissions = 0;

    if (type === 'personal') {
        const energy = parseFloat(elements.energy.value) || 0;
        const travel = parseFloat(elements.travel.value) || 0;
        const fuelType = elements.fuel.value;
        const householdSize = parseFloat(elements.householdSize.value) || 1;
        const region = elements.region.value;

        if (energy < 0 || travel < 0 || householdSize < 1 || energy > 10000 || travel > 50000 || householdSize > 20) {
            alert('Please enter valid inputs (Energy: 0-10000 kWh, Travel: 0-50000 miles, Household: 1-20 people)');
            return;
        }

        const energyEmissions = energy * emissionFactors.personal.energy[region];
        const travelEmissions = travel * emissionFactors.personal.travel[fuelType];
        yearlyEmissions = (energyEmissions + travelEmissions) * 12 / 1000 * (emissionFactors.personal.householdAdjustment / Math.sqrt(householdSize));
    } else if (type === 'factory') {
        const energy = parseFloat(elements.factoryEnergy.value) || 0;
        const fuelType = elements.factoryFuel.value;
        const industry = elements.industryType.value;
        const productionOutput = parseFloat(elements.productionOutput.value) || 0;
        const efficiencyFactor = parseFloat(elements.efficiencyFactor.value) || 1.0;

        if (energy < 0 || productionOutput < 0 || efficiencyFactor < 0.5 || energy > 1000000 || productionOutput > 10000000 || efficiencyFactor > 1.5) {
            alert('Please enter valid inputs (Energy: 0-1000000 MWh, Output: 0-10000000 tons, Efficiency: 0.5-1.5)');
            return;
        }

        const baseEmissions = energy * emissionFactors.factory.fuel[fuelType] * emissionFactors.factory.industry[industry];
        const productionAdjustment = productionOutput / 1000; // Normalize per thousand tons
        yearlyEmissions = baseEmissions * (1 / efficiencyFactor) * (1 + productionAdjustment / 100);
    }

    if (isNaN(yearlyEmissions) || yearlyEmissions < 0) {
        alert('Calculation error: Please check your inputs');
        return;
    }

    const creditsNeeded = Math.ceil(yearlyEmissions);
    elements.emissionResult.textContent = yearlyEmissions.toFixed(1) + ' tons CO₂/year';
    elements.creditResult.textContent = creditsNeeded;
    elements.result.style.display = 'block';
}

function handlePurchase() {
    if (!currentUser) {
        alert('Please login first');
        openModal(elements.loginModal);
        return;
    }
    
    const creditsNeeded = parseInt(elements.creditResult.textContent);
    if (creditsNeeded <= 0) {
        alert('Please calculate your footprint first');
        return;
    }
    
    showCreditSelection(creditsNeeded);
}

function showCreditSelection(creditsNeeded) {
    let html = '<h3>Select Credits to Offset</h3>';
    html += `<p class="credits-needed">Offset ${creditsNeeded} tons CO₂</p>`;
    html += '<div class="credit-options">';
    
    carbonCredits.forEach(credit => {
        const totalCost = (credit.price * creditsNeeded).toFixed(2);
        html += `
            <div class="credit-option">
                <div class="credit-option-header">
                    <h4>${credit.title}</h4>
                    <span class="credit-type">${credit.type}</span>
                </div>
                <p>📍 ${credit.location}</p>
                <p>💰 $${credit.price.toFixed(2)}/credit</p>
                <button class="btn btn-primary purchase-option-btn" onclick="openPurchaseModal(${credit.id}, ${creditsNeeded})">
                    Buy ${creditsNeeded} credits - $${totalCost}
                </button>
            </div>
        `;
    });
    
    html += '</div>';
    elements.creditDetailsContent.innerHTML = html;
    openModal(elements.detailsModal);
}

function openPurchaseModal(creditId, quantity) {
    if (!currentUser) {
        alert('Please login');
        openModal(elements.loginModal);
        return;
    }
    
    const credit = carbonCredits.find(c => c.id === creditId);
    if (!credit) return;
    
    currentPurchaseCredit = credit;
    const totalCost = (credit.price * quantity).toFixed(2);
    
    elements.purchaseContent.innerHTML = `
        <div class="purchase-header">
            <h2>Purchase Credits</h2>
            <div class="purchase-summary">
                <div class="purchase-item"><strong>Project:</strong> ${credit.title}</div>
                <div class="purchase-item"><strong>Credits:</strong> ${quantity}</div>
                <div class="purchase-item"><strong>Price:</strong> $${credit.price.toFixed(2)}/credit</div>
                <div class="purchase-total"><strong>Total:</strong> $${totalCost}</div>
            </div>
        </div>
        <div class="purchase-form">
            <h3>Payment Method</h3>
            <div class="payment-methods">
                <label class="payment-method">
                    <input type="radio" name="paymentMethod" value="credit-card" checked onclick="showPaymentDetails('credit-card')">
                    <span>Credit Card</span>
                </label>
                <label class="payment-method">
                    <input type="radio" name="paymentMethod" value="paypal" onclick="showPaymentDetails('paypal')">
                    <span>PayPal</span>
                </label>
                <label class="payment-method">
                    <input type="radio" name="paymentMethod" value="apple-pay" onclick="showPaymentDetails('apple-pay')">
                    <span>Apple Pay</span>
                </label>
                <label class="payment-method">
                    <input type="radio" name="paymentMethod" value="google-pay" onclick="showPaymentDetails('google-pay')">
                    <span>Google Pay</span>
                </label>
                <label class="payment-method">
                    <input type="radio" name="paymentMethod" value="bank-transfer" onclick="showPaymentDetails('bank-transfer')">
                    <span>Bank Transfer</span>
                </label>
                <label class="payment-method">
                    <input type="radio" name="paymentMethod" value="crypto" onclick="showPaymentDetails('crypto')">
                    <span>Crypto</span>
                </label>
            </div>
            <div id="payment-details">
                <div class="form-group">
                    <input type="text" id="cardNumber" placeholder="Card Number" maxlength="19">
                </div>
                <div class="form-row">
                    <input type="text" id="expiryDate" placeholder="MM/YY" maxlength="5">
                    <input type="text" id="cvv" placeholder="CVV" maxlength="3">
                </div>
                <div class="form-group">
                    <input type="text" id="cardName" placeholder="Name on Card">
                </div>
            </div>
        </div>
        <div class="purchase-benefits">
            <p><i class="fas fa-check"></i> ${credit.impact}</p>
            <p><i class="fas fa-check"></i> Verified project</p>
        </div>
    `;
    
    elements.confirmPurchaseBtn.style.display = 'block';
    closeModal(elements.detailsModal);
    openModal(elements.purchaseModal);
}

function showPaymentDetails(method) {
    selectedPaymentMethod = method;
    const detailsDiv = document.getElementById('payment-details');
    if (!detailsDiv) return;

    switch (method) {
        case 'credit-card':
            detailsDiv.innerHTML = `
                <div class="form-group">
                    <input type="text" id="cardNumber" placeholder="Card Number" maxlength="19">
                </div>
                <div class="form-row">
                    <input type="text" id="expiryDate" placeholder="MM/YY" maxlength="5">
                    <input type="text" id="cvv" placeholder="CVV" maxlength="3">
                </div>
                <div class="form-group">
                    <input type="text" id="cardName" placeholder="Name on Card">
                </div>
            `;
            break;
        case 'paypal':
            detailsDiv.innerHTML = `
                <p>Redirecting to PayPal... (Demo: Enter any email)</p>
                <div class="form-group">
                    <input type="email" id="paypalEmail" placeholder="PayPal Email">
                </div>`;
            break;
        case 'apple-pay':
            detailsDiv.innerHTML = `
                <p>Use Apple Pay button (Demo: Click to proceed)</p>
                <button class="btn btn-primary apple-pay-btn">Pay with Apple Pay</button>`;
            break;
        case 'google-pay':
            detailsDiv.innerHTML = `
                <p>Use Google Pay button (Demo: Click to proceed)</p>
                <button class="btn btn-primary google-pay-btn">Pay with Google Pay</button>`;
            break;
        case 'bank-transfer':
            detailsDiv.innerHTML = `
                <p>Bank details: IBAN: XXXX (Demo: Enter account number)</p>
                <div class="form-group">
                    <input type="text" id="bankAccount" placeholder="Bank Account Number">
                </div>`;
            break;
        case 'crypto':
            detailsDiv.innerHTML = `
                <p>Wallet address: 0x... (Demo: Select crypto type)</p>
                <div class="form-group">
                    <select id="cryptoType">
                        <option value="Bitcoin">Bitcoin</option>
                        <option value="Ethereum">Ethereum</option>
                    </select>
                </div>`;
            break;
        default:
            detailsDiv.innerHTML = '';
    }
}

function confirmPurchase() {
    let isValid = false;

    switch (selectedPaymentMethod) {
        case 'credit-card':
            const cardNumber = document.getElementById('cardNumber')?.value;
            const expiryDate = document.getElementById('expiryDate')?.value;
            const cvv = document.getElementById('cvv')?.value;
            const cardName = document.getElementById('cardName')?.value;
            isValid = cardNumber && expiryDate && cvv && cardName;
            break;
        case 'paypal':
            const paypalEmail = document.getElementById('paypalEmail')?.value;
            isValid = paypalEmail;
            break;
        case 'bank-transfer':
            const bankAccount = document.getElementById('bankAccount')?.value;
            isValid = bankAccount;
            break;
        case 'crypto':
            const cryptoType = document.getElementById('cryptoType')?.value;
            isValid = cryptoType;
            break;
        default:
            isValid = true; // Apple Pay, Google Pay (demo)
    }

    if (!isValid) {
        alert('Please fill all payment details');
        return;
    }
    
    const quantity = parseInt(elements.creditResult.textContent) || 10;
    const totalCost = (currentPurchaseCredit.price * quantity).toFixed(2);
    
    elements.purchaseContent.innerHTML = `
        <div class="purchase-success">
            <div class="success-icon"><i class="fas fa-check-circle"></i></div>
            <h2>Payment Successful!</h2>
            <div class="purchase-receipt">
                <p><strong>Project:</strong> ${currentPurchaseCredit.title}</p>
                <p><strong>Credits:</strong> ${quantity}</p>
                <p><strong>Method:</strong> ${selectedPaymentMethod.replace('-', ' ').toUpperCase()}</p>
                <p><strong>Total:</strong> $${totalCost}</p>
            </div>
            <p class="success-message">Thank you for your purchase!</p>
            <button class="btn btn-primary" onclick="closeModal(elements.purchaseModal)">Continue</button>
        </div>
    `;
    
    elements.confirmPurchaseBtn.style.display = 'none';
}

function handleViewDetails(credit) {
    elements.creditDetailsContent.innerHTML = `
        <h2>${credit.title}</h2>
        <div class="credit-detail-item"><strong>Type:</strong> ${credit.type}</div>
        <div class="credit-detail-item"><strong>Location:</strong> ${credit.location}</div>
        <div class="credit-detail-item"><strong>Price:</strong> $${credit.price.toFixed(2)}/credit</div>
        <div class="credit-detail-item"><strong>Impact:</strong> ${credit.impact}</div>
        <div style="margin-top: 15px;">
            <button class="btn btn-primary" style="width: 100%;" onclick="openPurchaseModal(${credit.id}, 10)">Buy Credits</button>
            <button class="btn btn-outline" style="width: 100%; margin-top: 8px;" onclick="closeModal(elements.detailsModal)">Close</button>
        </div>
    `;
    openModal(elements.detailsModal);
}

function loadCarbonCredits() {
    elements.creditsGrid.innerHTML = '';
    
    carbonCredits.forEach(credit => {
        const card = document.createElement('div');
        card.className = 'credit-card';
        card.innerHTML = `
            <div class="credit-image">${credit.type}</div>
            <div class="credit-details">
                <h3>${credit.title}</h3>
                <p>${credit.description}</p>
                <div class="credit-meta">
                    <span>${credit.type}</span>
                    <span>📍 ${credit.location}</span>
                </div>
                <div class="credit-price">$${credit.price.toFixed(2)}/credit</div>
                <button class="btn btn-outline view-details-btn" data-credit-id="${credit.id}">Details</button>
                <button class="btn btn-primary quick-purchase-btn" data-credit-id="${credit.id}" style="margin-top: 8px;">Buy Now</button>
            </div>
        `;
        elements.creditsGrid.appendChild(card);
    });
    
    document.querySelectorAll('.view-details-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const creditId = parseInt(btn.getAttribute('data-credit-id'));
            const credit = carbonCredits.find(c => c.id === creditId);
            if (credit) handleViewDetails(credit);
        });
    });
    
    document.querySelectorAll('.quick-purchase-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const creditId = parseInt(btn.getAttribute('data-credit-id'));
            openPurchaseModal(creditId, 10);
        });
    });
}

window.openPurchaseModal = openPurchaseModal;
window.showPaymentDetails = showPaymentDetails;
window.handleViewDetails = handleViewDetails;
window.closeModal = closeModal;
window.setupNavLinks = setupNavLinks;