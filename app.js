// === INITIALISATION ===
const now = new Date();

// 1. Gestion de la Date (Calendrier)
const dateInput = document.getElementById("transactionDate");
// Formater la date du jour pour l'input type="date" (YYYY-MM-DD)
const year = now.getFullYear();
const month = String(now.getMonth() + 1).padStart(2, '0');
const day = String(now.getDate()).padStart(2, '0');
dateInput.value = `${year}-${month}-${day}`;

// 2. Gestion de la Période (Mois Texte)
const periodInput = document.getElementById("customPeriod");
const options = { month: 'long', year: 'numeric' };
let defaultPeriod = new Date().toLocaleString('fr-FR', options);
periodInput.value = defaultPeriod.charAt(0).toUpperCase() + defaultPeriod.slice(1);

let receiptCounter = 1;
let historyData = [];

window.onload = function() { 
    loadData(); 
    updateFormLabels(); 
};

function loadData() {
    const saved = localStorage.getItem('wci_caisse_data');
    if (saved) {
        const data = JSON.parse(saved);
        receiptCounter = data.receiptCounter || 1;
        historyData = data.history || [];
        const nextEl = document.getElementById('nextNumber');
        if(nextEl) nextEl.textContent = receiptCounter;
        loadHistory();
    }
}

function saveData() {
    localStorage.setItem('wci_caisse_data', JSON.stringify({
        receiptCounter: receiptCounter,
        history: historyData,
        lastSave: new Date().toISOString()
    }));
}

window.updateFormLabels = function() {
    const type = document.getElementById('operationType').value;
    const isRetrait = type === 'retrait';
    
    const labelsName = document.querySelectorAll('[id^="label-name"]');
    const labelsPurp = document.querySelectorAll('[id^="label-purpose"]');
    
    labelsName.forEach(lbl => {
        lbl.textContent = isRetrait ? "Bénéficiaire (Qui reçoit ?)" : "Nom du Déposant";
    });
    labelsPurp.forEach(lbl => {
        lbl.textContent = isRetrait ? "Motif du retrait" : "Motif du versement";
    });
};

window.setCustomStartNumber = function() {
    const input = document.getElementById('customStartInput');
    const val = parseInt(input.value);
    if (isNaN(val) || val < 1) { alert("Numéro invalide."); return; }
    localStorage.setItem("receiptNumber", (val - 1).toString());
    receiptCounter = val;
    const nextEl = document.getElementById('nextNumber');
    if(nextEl) nextEl.textContent = receiptCounter;
    input.value = '';
    showStatus('✅ Numéro défini à ' + val, 'success');
    saveData();
};

window.resetAllData = function() {
    if(confirm("ATTENTION : Tout effacer ?")) {
        localStorage.removeItem('wci_caisse_data');
        localStorage.removeItem("receiptNumber");
        receiptCounter = 1;
        historyData = [];
        const nextEl = document.getElementById('nextNumber');
        if(nextEl) nextEl.textContent = 1;
        loadHistory();
        showStatus('🗑️ Réinitialisé.', 'success');
    }
};

function numberToWords(n) {
    if (!n || isNaN(n)) return "ZÉRO";
    n = parseInt(n);
    if (n === 0) return "ZÉRO";
    const ones = ["", "UN", "DEUX", "TROIS", "QUATRE", "CINQ", "SIX", "SEPT", "HUIT", "NEUF"];
    const teens = ["DIX", "ONZE", "DOUZE", "TREIZE", "QUATORZE", "QUINZE", "SEIZE", "DIX-SEPT", "DIX-HUIT", "DIX-NEUF"];
    const tens = ["", "", "VINGT", "TRENTE", "QUARANTE", "CINQUANTE", "SOIXANTE", "SOIXANTE-DIX", "QUATRE-VINGT", "QUATRE-VINGT-DIX"];
    function part(num) {
        let s = "";
        if(num > 99) { s += (Math.floor(num/100) === 1 ? "CENT " : ones[Math.floor(num/100)] + " CENT "); num %= 100; }
        if(num >= 10 && num < 20) { s += teens[num-10] + " "; num = 0; }
        else if(num >= 20) { s += tens[Math.floor(num/10)]; num %= 10; if(num > 0) s += "-" + ones[num]; s += " "; }
        else if(num > 0) s += ones[num] + " ";
        return s.trim();
    }
    let res = "";
    if(n >= 1000000) { let m = Math.floor(n/1000000); res += (m===1 ? "UN MILLION " : part(m) + " MILLIONS "); n %= 1000000; }
    if(n >= 1000) { let k = Math.floor(n/1000); res += (k===1 ? "MILLE " : part(k) + " MILLE "); n %= 1000; }
    if(n > 0) res += part(n);
    return res.trim();
}

function getBillBreakdown(amount) {
    const bills = [10000, 5000, 2000, 1000, 500, 250, 100, 50, 25, 10, 5];
    let breakdown = {};
    let remaining = amount;
    bills.forEach(bill => {
        if(remaining >= bill) {
            let count = Math.floor(remaining / bill);
            breakdown[bill] = count;
            remaining = remaining % bill;
        } else { breakdown[bill] = 0; }
    });
    return breakdown;
}

function getReceiptNumber() {
    let current = localStorage.getItem("receiptNumber");
    if(!current || isNaN(current)) current = 0;
    current = parseInt(current) + 1;
    localStorage.setItem("receiptNumber", current);
    return current;
}

// Fonction utilitaire pour formater la date choisie (YYYY-MM-DD -> DD-MMM-YY)
function formatTransactionDate(dateString) {
    if (!dateString) return "";
    const [year, month, day] = dateString.split('-');
    const months = ['JAN','FÉV','MAR','AVR','MAI','JUN','JUL','AOÛ','SEP','OCT','NOV','DÉC'];
    return `${day}-${months[parseInt(month)-1]}-${year.substring(2)}`;
}

// === CRÉATION DU REÇU UNIQUE ===
function createReceiptHTML(type, number, name, amount, purpose, transDate, periodText) {
    const amountStr = amount.toLocaleString('fr-FR');
    const amountWords = numberToWords(amount);
    const refNumber = "WCI" + number + "X" + Math.floor(Math.random()*1000);
    const upperName = name ? name.toUpperCase() : "INCONNU";
    const upperPurp = purpose ? purpose.toUpperCase() : "DIVERS";
    
    const isRetrait = type === 'retrait';

    const titleMain = isRetrait ? "RETRAIT ESPÈCES" : "VERSEMENT ESPÈCES";
    const actionVerb = isRetrait ? "DÉBITÉ" : "CRÉDITÉ";
    const amountLabel = isRetrait ? "MONTANT RETIRÉ" : "MONTANT VERSÉ";
    const boxTitle = isRetrait ? "BÉNÉFICIAIRE" : "DÉPOSANT";
    const lastSigTitle = isRetrait ? "Reçu Par" : "Déposé Par";
    const lastSigRole = isRetrait ? "Bénéficiaire" : "Déposant";
    const remarkPrefix = isRetrait ? "RETRAIT PAR" : "VERSEMENT PAR";

    const breakdown = getBillBreakdown(amount);

    return `
    <div class="receipt-card">
        <div class="rc-header-bar">
            <div class="rc-logo-text">WCI DJAGBLE</div>
            <div class="rc-title">${titleMain}<br><span class="rc-subtitle">CLIENT</span></div>
        </div>
        <div style="display:flex; flex-grow:1; gap:3mm;">
            <div class="rc-info-col">
                <div class="rc-row"><span class="rc-label">AGENCE :</span><span class="rc-value">WCI DJAGBLE SIÈGE</span></div>
                <div class="rc-row"><span class="rc-label">PÉRIODE :</span><span class="rc-value">${periodText}</span></div>
                <div class="rc-row"><span class="rc-label">RÉFÉRENCE :</span><span class="rc-value">${refNumber}</span></div>
                <div class="rc-row"><span class="rc-label">DATE :</span><span class="rc-value">${transDate}</span></div>
                <div class="rc-row"><span class="rc-label">MOTIF :</span><span class="rc-value">${upperPurp}</span></div>
                <div class="rc-row"><span class="rc-label">N° COMPTE :</span><span class="rc-value">140013590011</span></div>
                <div class="rc-row"><span class="rc-label">TITULAIRE :</span><span class="rc-value">WCI DJAGBLE</span></div>
                <div class="rc-row"><span class="rc-label">DEVISE :</span><span class="rc-value">XOF</span></div>
                <div class="rc-row"><span class="rc-label">${amountLabel} :</span><span class="rc-value" style="font-weight:bold;">${amountStr}</span></div>
                <div class="rc-row"><span class="rc-label">TIMBRE :</span><span class="rc-value">100</span></div>
                <div class="rc-row"><span class="rc-label">COMPTE ${actionVerb} :</span><span class="rc-value" style="font-weight:bold;">${amountStr}</span></div>
                <div class="rc-row" style="margin-top:2px;"><span class="rc-label">REMARQUES :</span><span class="rc-value">${remarkPrefix} ${upperName}</span></div>
            </div>
            <div class="rc-right-col">
                <div class="rc-depositor-box">
                    <div class="rc-dep-title">${boxTitle}</div>
                    <div class="rc-dep-field"><strong>Nom :</strong> ${upperName}</div>
                    <div class="rc-dep-field"><strong>Sign :</strong></div>
                    <div style="position:absolute; bottom:2mm; right:2mm; font-family:cursive; color:#000080; font-size:9px; transform:rotate(-10deg);">Signé</div>
                </div>
                <table class="rc-bill-table">
                    <tr><td class="rc-bill-header">10k</td><td>${breakdown[10000]||''}</td><td class="rc-bill-header">250</td><td>${breakdown[250]||''}</td></tr>
                    <tr><td class="rc-bill-header">5k</td><td>${breakdown[5000]||''}</td><td class="rc-bill-header">200</td><td>${breakdown[200]||''}</td></tr>
                    <tr><td class="rc-bill-header">2k</td><td>${breakdown[2000]||''}</td><td class="rc-bill-header">100</td><td>${breakdown[100]||''}</td></tr>
                    <tr><td class="rc-bill-header">1k</td><td>${breakdown[1000]||''}</td><td class="rc-bill-header">50</td><td>${breakdown[50]||''}</td></tr>
                    <tr><td class="rc-bill-header">500</td><td>${breakdown[500]||''}</td><td class="rc-bill-header">25</td><td>${breakdown[25]||''}</td></tr>
                    <tr><td class="rc-bill-header">500p</td><td>${breakdown[5]||''}</td><td class="rc-bill-header">10</td><td>${breakdown[10]||''}</td></tr>
                </table>
            </div>
        </div>
        <div class="rc-footer" style="border:none; padding-top:0; margin-top:0;">
            <div class="rc-op-signature" style="font-size:6px;">
                <span>Date: ${transDate}</span>
                <span>[Numéro du folio]</span>
            </div>
            
            <div class="rc-stamp-box">
                <span>WCI DJAGBLE</span>
                <span>CACHE COMPTABLE</span>
            </div>

            <div class="rc-signatures">
                <div class="rc-sig-block"><div class="rc-sig-title">Comptable</div><div class="rc-sig-line"></div><div class="rc-sig-name">Nwachukwu</div><div class="rc-sig-role">Visa</div></div>
                <div class="rc-sig-block"><div class="rc-sig-title">Autorisé</div><div class="rc-sig-line"></div><div class="rc-sig-name">FMC Aline</div><div class="rc-sig-role">Visa</div></div>
                <div class="rc-sig-block"><div class="rc-sig-title">Approuvé (Pr)</div><div class="rc-sig-line"></div><div class="rc-sig-name">Pr</div><div class="rc-sig-role">Visa</div></div>
                <div class="rc-sig-block"><div class="rc-sig-title">${lastSigTitle}</div><div class="rc-sig-line"></div><div class="rc-sig-name">${name}</div><div class="rc-sig-role">${lastSigRole}</div></div>
            </div>
        </div>
    </div>`;
}

window.generatePreview = function() {
    const type = document.getElementById('operationType').value;
    const periodText = document.getElementById('customPeriod').value || "Période";
    // Récupérer la date du calendrier
    const rawDate = document.getElementById('transactionDate').value;
    const transDate = formatTransactionDate(rawDate);

    const container = document.getElementById('previewContainer');
    container.innerHTML = '';
    let count = 0;
    for(let i=1; i<=3; i++) {
        const amount = document.getElementById('amount'+i).value;
        const name = document.getElementById('name'+i).value;
        const purpose = document.getElementById('purpose'+i).value;
        if(amount && name) {
            count++;
            const html = createReceiptHTML(type, receiptCounter + (count-1), name, parseInt(amount), purpose, transDate, periodText);
            container.innerHTML += html;
            if(i<3) container.innerHTML += '<div style="border-top:2px dashed #ccc; margin:10px 0;"></div>';
        }
    }
    if(count===0) container.innerHTML = '<div class="empty-state">Remplissez au moins une opération</div>';
    showStatus('✅ Aperçu généré', 'success');
};

window.generatePDF = async function() {
    const type = document.getElementById('operationType').value;
    const periodText = document.getElementById('customPeriod').value || "Période";
    // Récupérer la date du calendrier
    const rawDate = document.getElementById('transactionDate').value;
    const transDate = formatTransactionDate(rawDate);
    
    const entries = [];
    for(let i=1; i<=3; i++) {
        const amount = document.getElementById('amount'+i).value;
        const name = document.getElementById('name'+i).value;
        const purpose = document.getElementById('purpose'+i).value;
        if(amount && name) entries.push({ amount: parseInt(amount), name, purpose });
    }
    if(entries.length === 0) { alert("⚠️ Remplissez au moins une opération."); return; }

    document.getElementById('loadingOverlay').classList.add('show');
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const receiptWidthMM = 190;
        const receiptHeightMM = 90; 
        let yPos = 10;

        for(let i=0; i<entries.length; i++) {
            const entry = entries[i];
            const receiptNo = getReceiptNumber();
            
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = createReceiptHTML(type, receiptNo, entry.name, entry.amount, entry.purpose, transDate, periodText);
            const receiptElement = tempDiv.firstElementChild;
            
            receiptElement.style.width = receiptWidthMM + 'mm';
            receiptElement.style.height = receiptHeightMM + 'mm';
            receiptElement.style.position = 'absolute';
            receiptElement.style.left = '-9999px';
            receiptElement.style.background = '#ffffff';
            document.body.appendChild(receiptElement);

            const canvas = await html2canvas(receiptElement, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false });
            document.body.removeChild(receiptElement);

            const imgData = canvas.toDataURL('image/png');
            doc.addImage(imgData, 'PNG', 10, yPos, receiptWidthMM, receiptHeightMM);

            if(i < 2) {
                const nextY = yPos + receiptHeightMM + 5;
                doc.setDrawColor(200); doc.setLineWidth(0.3); doc.setLineDash([2, 2]);
                doc.line(10, nextY, 200, nextY);
                doc.setLineDash([]);
                yPos = nextY + 5;
            }
            addToHistory(receiptNo, entry.name, entry.amount, type, transDate);
        }
        
        const safePeriod = periodText.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const fileName = `WCI_${type==='retrait'?'Retrait':'Versement'}_${safePeriod}.pdf`;
        
        doc.save(fileName);
        
        receiptCounter = parseInt(localStorage.getItem("receiptNumber")) + 1;
        const nextEl = document.getElementById('nextNumber');
        if(nextEl) nextEl.textContent = receiptCounter;
        saveData();
        showStatus('✅ Reçus générés !', 'success');
    } catch (error) {
        console.error(error);
        showStatus('❌ Erreur', 'error');
    } finally {
        document.getElementById('loadingOverlay').classList.remove('show');
    }
};

function addToHistory(no, name, amount, type, date) {
    historyData.unshift({ no, name, amount, type, date, timestamp: new Date().toLocaleString() });
    if(historyData.length > 50) historyData.pop();
    loadHistory(); saveData();
}

function loadHistory() {
    const list = document.getElementById('historyList');
    if(!list) return;
    if(historyData.length === 0) { list.innerHTML = '<div style="padding:10px; color:#999; text-align:center;">Vide</div>'; return; }
    list.innerHTML = historyData.slice(0, 10).map(h => `
        <div class="history-item">
            <div><strong>#${h.no}</strong> ${h.type==='retrait'?'🔴':'🟢'} - ${h.name}<br><small style="color:#666">${h.date}</small></div>
            <div style="font-weight:bold;">${h.amount} FCFA</div>
        </div>`).join('');
}

window.clearHistory = function() { if(confirm('Effacer ?')) { historyData = []; loadHistory(); saveData(); } };
window.exportData = function() {
    const blob = new Blob([JSON.stringify({counter: receiptCounter, history: historyData}, null, 2)], {type: 'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'WCI_Caisse_Backup.json'; a.click();
};
window.importData = function(e) {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const data = JSON.parse(evt.target.result);
            if(data.counter) receiptCounter = data.counter;
            if(data.history) historyData = data.history;
            const nextEl = document.getElementById('nextNumber');
            if(nextEl) nextEl.textContent = receiptCounter;
            saveData(); loadHistory();
            showStatus('📂 Chargé', 'success');
        } catch(err) { alert('Fichier invalide'); }
    };
    reader.readAsText(file); e.target.value = '';
};
function showStatus(msg, type) {
    const el = document.getElementById('status');
    if(!el) return;
    el.textContent = msg; el.className = `status ${type} show`;
    setTimeout(() => { if(el.textContent === msg) el.className = 'status'; }, 4000);
}