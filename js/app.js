/* ==========================================================================
   QuickBill Pro — Main Application Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const {
    formatCurrency,
    numberToIndianWords,
    escapeHtml,
    generateDigitalStampSVG,
    compressImageFile,
    decodeUpiQrFromImageFile,
    buildUpiUri,
    formatDateIN,
    showToast,
  } = QuickBillUtils;

  // Current active bill state in editor
  let currentBill = createBlankBill();
  let amountReceivedManuallyEdited = false;

  function createBlankBill() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      id: null,
      docTitle: 'INVOICE',
      billNumber: QuickBillStore.peekNextBillNumber(),
      date: today,
      customerName: '',
      customerPhone: '',
      customerAddress: '',
      items: [
        { id: 'row_' + Date.now(), name: '', qty: 1, unit: 'pcs', price: '', disc: 0 },
      ],
      billDiscountValue: 0,
      billDiscountType: 'flat',
      extraChargeLabel: 'Delivery / Packing',
      extraChargeAmount: 0,
      paymentMode: 'Cash',
      amountReceived: '',
      roundOff: true,
      showQr: true,
      notes: '',
    };
  }

  /* ========================================================================
     1. INITIALIZATION & APP LOCK
     ======================================================================== */
  function refreshEntireUiFromStore(options = {}) {
    applyBrandThemeToRoot();
    const activeEl = document.activeElement;
    const isTypingInSettings =
      options.isBackground &&
      activeEl &&
      activeEl.closest &&
      activeEl.closest('#shopSettingsForm');
    if (!isTypingInSettings) {
      populateSettingsForm();
    }
    refreshAutocompleteLists();
    if (!currentBill.id) {
      currentBill.billNumber = QuickBillStore.peekNextBillNumber();
      const bnEl = document.getElementById('billNumber');
      if (bnEl) bnEl.value = currentBill.billNumber;
    }
    renderLiveBillPreview();
    updateNavBadges();

    // Also refresh whichever secondary tab is currently open
    const activeTab = document.querySelector('.tab-view.active');
    if (activeTab) {
      if (activeTab.id === 'tab-history') renderHistoryTable();
      if (activeTab.id === 'tab-products') renderProductsTable();
      if (activeTab.id === 'tab-customers') renderCustomersTable();
    }
  }

  function initApp() {
    applyBrandThemeToRoot();
    bindNavigation();
    bindEditorEvents();
    bindPreviewToolbarEvents();
    bindHistoryEvents();
    bindProductRateEvents();
    bindCustomerEvents();
    bindSettingsEvents();
    bindCloudSyncEvents();

    populateSettingsForm();
    refreshAutocompleteLists();
    loadBillIntoEditor(currentBill);
    updateNavBadges();
    setupMandatoryBusinessLock();
    registerServiceWorker();
    if (!QuickBillStore.isCloudConfigured()) {
      const txt = document.getElementById('syncStatusText');
      const dot = document.getElementById('syncStatusDot');
      if (txt) txt.textContent = 'Local Mode (Click to Sync)';
      if (dot) dot.className = 'sync-dot';
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  function setupMandatoryBusinessLock() {
    const lockScreen = document.getElementById('lockScreen');
    const lockAppBtn = document.getElementById('lockAppBtn');
    const lockShopName = document.getElementById('lockShopName');
    const unlockForm = document.getElementById('unlockForm');
    const pinInput = document.getElementById('unlockPinInput');
    const errText = document.getElementById('unlockError');
    const statusMsg = document.getElementById('unlockStatusMsg');
    const submitBtn = document.getElementById('unlockSubmitBtn');

    const settings = QuickBillStore.getSettings();
    if (lockShopName) {
      lockShopName.textContent =
        settings.shopName
          ? settings.shopName
          : 'Business Billing Login';
    }

    const isUnlocked = sessionStorage.getItem('qb_unlocked') === 'true';
    if (isUnlocked) {
      lockScreen.classList.add('hidden');
      // Pull latest cloud profile in background if already unlocked in this tab
      QuickBillStore.pullFromGitHub(true).then((pulled) => {
        if (pulled) refreshEntireUiFromStore();
      });
    } else {
      lockScreen.classList.remove('hidden');
      setTimeout(() => pinInput && pinInput.focus(), 100);
    }

    unlockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const entered = pinInput.value.trim();
      errText.classList.add('hidden');
      statusMsg.classList.remove('hidden');
      statusMsg.textContent = QuickBillStore.isCloudConfigured() ? 'Verifying password & syncing Business Profile from Cloud...' : 'Verifying password & loading local workspace...';
      submitBtn.disabled = true;

      const result = await QuickBillStore.authenticateAndSyncProfile(entered);
      submitBtn.disabled = false;
      statusMsg.classList.add('hidden');

      if (result.ok) {
        sessionStorage.setItem('qb_unlocked', 'true');
        lockScreen.classList.add('hidden');
        pinInput.value = '';
        refreshEntireUiFromStore();
        showToast(QuickBillStore.isCloudConfigured() ? '✓ Business Profile unlocked & synced across devices!' : '✓ Demo Business Profile unlocked (Local Mode)!');
      } else {
        errText.textContent = result.error || 'Incorrect Business Password. Please try again.';
        errText.classList.remove('hidden');
        pinInput.select();
      }
    });

    if (lockAppBtn) {
      lockAppBtn.addEventListener('click', () => {
        sessionStorage.removeItem('qb_unlocked');
        const latestSettings = QuickBillStore.getSettings();
        if (lockShopName) {
          lockShopName.textContent = latestSettings.shopName || 'Business Billing Login';
        }
        lockScreen.classList.remove('hidden');
        pinInput.value = '';
        pinInput.focus();
      });
    }

    // Auto-refresh from cloud when switching back to this browser tab / Android APK on any device
    const checkCloudChanges = async () => {
      if (sessionStorage.getItem('qb_unlocked') === 'true' && !document.hidden) {
        const updated = await QuickBillStore.checkForRemoteUpdates();
        if (updated) {
          refreshEntireUiFromStore({ isBackground: true });
        }
      }
    };

    window.addEventListener('focus', checkCloudChanges);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkCloudChanges();
    });
    window.addEventListener('online', () => {
      if (sessionStorage.getItem('qb_unlocked') === 'true') {
        if (QuickBillStore.isCloudConfigured()) QuickBillStore.pushToGitHub(true).then(() => checkCloudChanges());
      }
    });

    // Instant real-time sync across tabs/simulators + Continuous 8-second Cloud Sync across PC, Mobile APK & Tablet APK
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.startsWith('qb_pro_') && sessionStorage.getItem('qb_unlocked') === 'true') {
        refreshEntireUiFromStore({ isBackground: true });
      }
    });

    setInterval(checkCloudChanges, 8000);
  }

  function applyBrandThemeToRoot() {
    const settings = QuickBillStore.getSettings();
    const color = settings.brandColor || '#1e40af';
    document.documentElement.style.setProperty('--bill-accent', color);
    document.documentElement.style.setProperty('--bill-accent-soft', hexToRgba(color, 0.07));
    document.documentElement.style.setProperty('--bill-accent-border', hexToRgba(color, 0.28));

    // Update top header shop identity
    const navTitle = document.getElementById('navShopTitle');
    const navBadge = document.getElementById('navShopLogoBadge');
    if (navTitle) navTitle.textContent = settings.shopName || 'QuickBill Pro';
    if (navBadge) {
      if (settings.logoDataUrl) {
        navBadge.innerHTML = `<img src="${settings.logoDataUrl}" alt="Logo" />`;
      } else {
        const initials = (settings.shopName || 'QB')
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        navBadge.textContent = initials || 'QB';
      }
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '#1e40af').replace('#', '');
    const bigint = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /* ========================================================================
     2. TAB NAVIGATION
     ======================================================================== */
  function switchTab(tabName) {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-view').forEach((view) => {
      view.classList.toggle('active', view.id === `tab-${tabName}`);
    });

    if (tabName === 'history') renderHistoryTable();
    if (tabName === 'products') renderProductsTable();
    if (tabName === 'customers') renderCustomersTable();
    if (tabName === 'settings') populateSettingsForm();
    if (tabName === 'billing') {
      renderLiveBillPreview();
      requestAnimationFrame(scaleBillSheetForViewport);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bindNavigation() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
    });

    // Mobile & Tablet Billing View Switcher (Form + Preview | Form Only | Preview Only)
    const workspace = document.getElementById('billingWorkspace');
    document.querySelectorAll('[data-bill-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.billView;
        document.querySelectorAll('[data-bill-view]').forEach((b) => b.classList.toggle('active', b === btn));
        if (workspace) {
          workspace.classList.remove('mode-editor', 'mode-preview');
          if (mode === 'editor') workspace.classList.add('mode-editor');
          if (mode === 'preview') workspace.classList.add('mode-preview');
        }
        requestAnimationFrame(scaleBillSheetForViewport);
      });
    });

    window.addEventListener('resize', () => {
      requestAnimationFrame(scaleBillSheetForViewport);
    });

    window.addEventListener('beforeprint', () => {
      resetBillSheetScale();
    });

    window.addEventListener('afterprint', () => {
      requestAnimationFrame(scaleBillSheetForViewport);
    });
  }

  function resetBillSheetScale() {
    const sheet = document.getElementById('printableBillArea');
    const wrapper = document.getElementById('billScaleWrapper');
    if (sheet) {
      sheet.style.transform = 'none';
      sheet.style.transformOrigin = 'top center';
    }
    if (wrapper) {
      wrapper.style.height = 'auto';
    }
  }

  function scaleBillSheetForViewport() {
    const stage = document.getElementById('billStageScroll');
    const wrapper = document.getElementById('billScaleWrapper');
    const sheet = document.getElementById('printableBillArea');
    if (!stage || !wrapper || !sheet) return;

    // Reset first to measure natural dimensions
    sheet.style.transform = 'none';
    wrapper.style.height = 'auto';

    const availWidth = stage.clientWidth - 20;
    const naturalWidth = sheet.offsetWidth;
    const naturalHeight = sheet.offsetHeight;

    if (availWidth > 0 && naturalWidth > availWidth) {
      const scale = Math.max(0.32, Math.min(1, availWidth / naturalWidth));
      sheet.style.transformOrigin = 'top center';
      sheet.style.transform = `scale(${scale})`;
      wrapper.style.height = `${Math.ceil(naturalHeight * scale) + 12}px`;
    }
  }

  function updateNavBadges() {
    const state = QuickBillStore.getState();
    document.getElementById('navBillsCount').textContent = state.bills.length;
    document.getElementById('navProductsCount').textContent = state.products.length;
  }

  /* ========================================================================
     3. BILL EDITOR & LINE ITEMS
     ======================================================================== */
  function loadBillIntoEditor(bill) {
    currentBill = structuredClone(bill);
    amountReceivedManuallyEdited = Boolean(bill.id);

    document.getElementById('editorModeTitle').textContent = bill.id
      ? `Editing Bill #${bill.billNumber}`
      : 'Create New Bill';
    document.getElementById('saveBillBtnText').textContent = bill.id ? 'Update Bill' : 'Save Bill';

    document.getElementById('billDocTitle').value = currentBill.docTitle || 'INVOICE';
    document.getElementById('billNumber').value = currentBill.billNumber || QuickBillStore.peekNextBillNumber();
    document.getElementById('billDate').value = currentBill.date || new Date().toISOString().slice(0, 10);

    document.getElementById('custName').value = currentBill.customerName || '';
    document.getElementById('custPhone').value = currentBill.customerPhone || '';
    document.getElementById('custAddress').value = currentBill.customerAddress || '';

    document.getElementById('billDiscountValue').value = currentBill.billDiscountValue || 0;
    document.getElementById('billDiscountType').value = currentBill.billDiscountType || 'flat';
    document.getElementById('extraChargeLabel').value = currentBill.extraChargeLabel || 'Delivery / Packing';
    document.getElementById('extraChargeAmount').value = currentBill.extraChargeAmount || 0;
    document.getElementById('paymentMode').value = currentBill.paymentMode || 'Cash';
    document.getElementById('roundOffToggle').checked = currentBill.roundOff !== false;
    document.getElementById('showQrOnBillToggle').checked = currentBill.showQr !== false;
    document.getElementById('billNotes').value = currentBill.notes || '';

    renderLineItemRows();
    recalculateAndSyncPreview();
  }

  function renderLineItemRows() {
    const tbody = document.getElementById('lineItemsBody');
    tbody.innerHTML = '';

    currentBill.items.forEach((item, idx) => {
      const tr = document.createElement('tr');
      const lineTotal = computeLineItemTotal(item);

      tr.innerHTML = `
        <td class="item-row-num">${idx + 1}</td>
        <td>
          <input type="text" class="row-name-input" data-idx="${idx}" list="savedProductsList"
            placeholder="Type product or item name..." value="${escapeHtml(item.name)}" autocomplete="off" />
        </td>
        <td>
          <input type="number" class="row-qty-input" data-idx="${idx}" min="0.01" step="any"
            value="${item.qty ?? 1}" />
        </td>
        <td>
          <select class="row-unit-input" data-idx="${idx}">
            ${['pcs', 'nos', 'kg', 'gm', 'ltr', 'mtr', 'box', 'pkt', 'set', 'pair', 'service']
              .map((u) => `<option value="${u}" ${item.unit === u ? 'selected' : ''}>${u}</option>`)
              .join('')}
          </select>
        </td>
        <td>
          <input type="number" class="row-price-input" data-idx="${idx}" min="0" step="any"
            placeholder="0.00" value="${item.price !== '' ? item.price : ''}" />
        </td>
        <td>
          <input type="number" class="row-disc-input" data-idx="${idx}" min="0" step="any"
            placeholder="0" value="${item.disc || 0}" />
        </td>
        <td class="item-line-total" id="rowTotalCell_${idx}">${formatCurrency(lineTotal, false)}</td>
        <td class="text-center">
          <button type="button" class="remove-row-btn" data-idx="${idx}" title="Remove Row">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            </svg>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    // Bind row input listeners
    tbody.querySelectorAll('.row-name-input').forEach((input) => {
      input.addEventListener('input', (e) => {
        const idx = Number(e.target.dataset.idx);
        const val = e.target.value;
        currentBill.items[idx].name = val;

        // Check if matches a saved product rate (auto-fill price & unit!)
        const matchedProd = QuickBillStore.getState().products.find(
          (p) => p.name.toLowerCase() === val.trim().toLowerCase()
        );
        if (matchedProd) {
          currentBill.items[idx].price = matchedProd.price;
          currentBill.items[idx].unit = matchedProd.unit || 'pcs';
          const tr = e.target.closest('tr');
          const priceInput = tr.querySelector('.row-price-input');
          const unitSelect = tr.querySelector('.row-unit-input');
          if (priceInput) priceInput.value = matchedProd.price;
          if (unitSelect) unitSelect.value = matchedProd.unit || 'pcs';
          updateRowTotalDisplay(idx);
        }
        recalculateAndSyncPreview();
      });
    });

    tbody.querySelectorAll('.row-qty-input').forEach((input) => {
      input.addEventListener('input', (e) => {
        const idx = Number(e.target.dataset.idx);
        currentBill.items[idx].qty = e.target.value;
        updateRowTotalDisplay(idx);
        recalculateAndSyncPreview();
      });
    });

    tbody.querySelectorAll('.row-unit-input').forEach((select) => {
      select.addEventListener('change', (e) => {
        const idx = Number(e.target.dataset.idx);
        currentBill.items[idx].unit = e.target.value;
        recalculateAndSyncPreview();
      });
    });

    tbody.querySelectorAll('.row-price-input').forEach((input) => {
      input.addEventListener('input', (e) => {
        const idx = Number(e.target.dataset.idx);
        currentBill.items[idx].price = e.target.value;
        updateRowTotalDisplay(idx);
        recalculateAndSyncPreview();
      });

      // Press Enter in Price input on last row -> add new row automatically
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const idx = Number(e.target.dataset.idx);
          if (idx === currentBill.items.length - 1) {
            addNewItemRow(true);
          }
        }
      });
    });

    tbody.querySelectorAll('.row-disc-input').forEach((input) => {
      input.addEventListener('input', (e) => {
        const idx = Number(e.target.dataset.idx);
        currentBill.items[idx].disc = e.target.value;
        updateRowTotalDisplay(idx);
        recalculateAndSyncPreview();
      });
    });

    tbody.querySelectorAll('.remove-row-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const idx = Number(e.currentTarget.dataset.idx);
        if (currentBill.items.length <= 1) {
          currentBill.items[0] = { id: 'row_' + Date.now(), name: '', qty: 1, unit: 'pcs', price: '', disc: 0 };
        } else {
          currentBill.items.splice(idx, 1);
        }
        renderLineItemRows();
        recalculateAndSyncPreview();
      });
    });
  }

  function computeLineItemTotal(item) {
    const qty = Math.max(0, Number(item.qty) || 0);
    const price = Math.max(0, Number(item.price) || 0);
    const disc = Math.max(0, Number(item.disc) || 0);
    return Math.max(0, qty * price - disc);
  }

  function updateRowTotalDisplay(idx) {
    const cell = document.getElementById(`rowTotalCell_${idx}`);
    if (cell && currentBill.items[idx]) {
      cell.textContent = formatCurrency(computeLineItemTotal(currentBill.items[idx]), false);
    }
  }

  function addNewItemRow(focusNew = true) {
    currentBill.items.push({
      id: 'row_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      name: '',
      qty: 1,
      unit: 'pcs',
      price: '',
      disc: 0,
    });
    renderLineItemRows();
    recalculateAndSyncPreview();
    if (focusNew) {
      const inputs = document.querySelectorAll('.row-name-input');
      if (inputs.length) inputs[inputs.length - 1].focus();
    }
  }

  function calculateBillTotals() {
    const validItems = currentBill.items.filter(
      (i) => (i.name && String(i.name).trim() !== '') || Number(i.price) > 0
    );

    let subtotal = 0;
    let totalQty = 0;

    currentBill.items.forEach((item) => {
      const lineTotal = computeLineItemTotal(item);
      subtotal += lineTotal;
      if (item.name || Number(item.price) > 0) {
        totalQty += Number(item.qty) || 0;
      }
    });

    const discVal = Math.max(0, Number(currentBill.billDiscountValue) || 0);
    const discType = currentBill.billDiscountType || 'flat';
    const billDiscountAmount =
      discType === 'percent' ? Math.min(subtotal, (subtotal * discVal) / 100) : Math.min(subtotal, discVal);

    const extraChargeAmount = Math.max(0, Number(currentBill.extraChargeAmount) || 0);
    const rawTotal = Math.max(0, subtotal - billDiscountAmount + extraChargeAmount);

    const grandTotal = currentBill.roundOff ? Math.round(rawTotal) : rawTotal;
    const roundOffDiff = grandTotal - rawTotal;

    // Determine Amount Received & Balance Due
    let amountReceived = grandTotal;
    if (currentBill.paymentMode === 'Credit / Unpaid') {
      amountReceived = amountReceivedManuallyEdited ? Number(currentBill.amountReceived) || 0 : 0;
    } else if (amountReceivedManuallyEdited && currentBill.amountReceived !== '') {
      amountReceived = Math.max(0, Number(currentBill.amountReceived) || 0);
    } else {
      currentBill.amountReceived = grandTotal;
      const recInput = document.getElementById('amountReceived');
      if (recInput && document.activeElement !== recInput) {
        recInput.value = grandTotal > 0 ? grandTotal : '';
      }
    }

    const balanceDue = Math.max(0, grandTotal - amountReceived);
    let status = 'PAID';
    if (grandTotal > 0 && balanceDue >= grandTotal) {
      status = 'UNPAID';
    } else if (balanceDue > 0.01) {
      status = 'PARTIAL';
    }

    return {
      validItemsCount: validItems.length || 1,
      totalQty,
      subtotal,
      billDiscountAmount,
      extraChargeAmount,
      roundOffDiff,
      grandTotal,
      amountReceived,
      balanceDue,
      status,
    };
  }

  function recalculateAndSyncPreview() {
    const calc = calculateBillTotals();
    document.getElementById('editorItemsSummary').textContent = `${calc.validItemsCount} Item(s) | Total Qty: ${calc.totalQty}`;
    const mobBadge = document.getElementById('mobilePreviewTotalBadge');
    if (mobBadge) mobBadge.textContent = formatCurrency(calc.grandTotal);
    renderLiveBillPreview(calc);
  }

  function bindEditorEvents() {
    document.getElementById('addItemRowBtn').addEventListener('click', () => addNewItemRow(true));

    // Global Alt+N shortcut to add product row
    window.addEventListener('keydown', (e) => {
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        addNewItemRow(true);
      }
    });

    document.getElementById('resetBillBtn').addEventListener('click', () => {
      loadBillIntoEditor(createBlankBill());
      showToast('Started a fresh bill');
    });

    document.getElementById('walkInCustomerBtn').addEventListener('click', () => {
      currentBill.customerName = 'Walk-in Cash Customer';
      currentBill.customerPhone = '';
      currentBill.customerAddress = '';
      document.getElementById('custName').value = currentBill.customerName;
      document.getElementById('custPhone').value = '';
      document.getElementById('custAddress').value = '';
      recalculateAndSyncPreview();
    });

    const syncSimpleField = (id, key, isCheckbox = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener(isCheckbox ? 'change' : 'input', (e) => {
        currentBill[key] = isCheckbox ? e.target.checked : e.target.value;
        if (key === 'paymentMode' && e.target.value === 'Credit / Unpaid') {
          amountReceivedManuallyEdited = true;
          currentBill.amountReceived = 0;
          document.getElementById('amountReceived').value = 0;
        } else if (key === 'paymentMode') {
          amountReceivedManuallyEdited = false;
        }
        recalculateAndSyncPreview();
      });
    };

    syncSimpleField('billDocTitle', 'docTitle');
    syncSimpleField('billNumber', 'billNumber');
    syncSimpleField('billDate', 'date');
    syncSimpleField('custAddress', 'customerAddress');
    syncSimpleField('billDiscountValue', 'billDiscountValue');
    syncSimpleField('billDiscountType', 'billDiscountType');
    syncSimpleField('extraChargeLabel', 'extraChargeLabel');
    syncSimpleField('extraChargeAmount', 'extraChargeAmount');
    syncSimpleField('paymentMode', 'paymentMode');
    syncSimpleField('roundOffToggle', 'roundOff', true);
    syncSimpleField('showQrOnBillToggle', 'showQr', true);
    syncSimpleField('billNotes', 'notes');

    // Customer Name & Phone auto-fill from saved customers
    document.getElementById('custName').addEventListener('input', (e) => {
      const val = e.target.value;
      currentBill.customerName = val;
      const found = QuickBillStore.getState().customers.find(
        (c) => c.name.toLowerCase() === val.trim().toLowerCase()
      );
      if (found) {
        if (found.phone && !currentBill.customerPhone) {
          currentBill.customerPhone = found.phone;
          document.getElementById('custPhone').value = found.phone;
        }
        if (found.address && !currentBill.customerAddress) {
          currentBill.customerAddress = found.address;
          document.getElementById('custAddress').value = found.address;
        }
      }
      recalculateAndSyncPreview();
    });

    document.getElementById('custPhone').addEventListener('input', (e) => {
      const val = e.target.value;
      currentBill.customerPhone = val;
      const found = QuickBillStore.getState().customers.find((c) => c.phone === val.trim());
      if (found) {
        if (found.name && !currentBill.customerName) {
          currentBill.customerName = found.name;
          document.getElementById('custName').value = found.name;
        }
        if (found.address && !currentBill.customerAddress) {
          currentBill.customerAddress = found.address;
          document.getElementById('custAddress').value = found.address;
        }
      }
      recalculateAndSyncPreview();
    });

    document.getElementById('amountReceived').addEventListener('input', (e) => {
      amountReceivedManuallyEdited = true;
      currentBill.amountReceived = e.target.value;
      recalculateAndSyncPreview();
    });

    document.getElementById('markFullPaidBtn').addEventListener('click', () => {
      amountReceivedManuallyEdited = false;
      recalculateAndSyncPreview();
    });

    // Primary Action Buttons
    document.getElementById('saveBillBtn').addEventListener('click', () => {
      handleSaveCurrentBill(false);
    });

    document.getElementById('saveAndPrintBtn').addEventListener('click', () => {
      const saved = handleSaveCurrentBill(true);
      if (saved) {
        setTimeout(() => window.print(), 150);
      }
    });

    document.getElementById('quickPrintBtn').addEventListener('click', () => {
      window.print();
    });

    document.getElementById('downloadPdfBtn').addEventListener('click', () => {
      downloadCurrentBillPdf();
    });

    document.getElementById('whatsappShareBtn').addEventListener('click', () => {
      shareCurrentBillOnWhatsApp();
    });
  }

  function handleSaveCurrentBill(keepInEditor = false) {
    const nonEmptyItems = currentBill.items.filter(
      (i) => (i.name && String(i.name).trim() !== '') || Number(i.price) > 0
    );

    if (nonEmptyItems.length === 0) {
      showToast('Please enter at least one product name and price', 'error');
      return null;
    }

    const calc = calculateBillTotals();
    const autoSaveProds = document.getElementById('autoSaveProductsToggle').checked;

    const billPayload = {
      ...currentBill,
      items: nonEmptyItems.map((i) => ({
        ...i,
        name: String(i.name || 'Item').trim(),
        qty: Number(i.qty) || 1,
        price: Number(i.price) || 0,
        disc: Number(i.disc) || 0,
        lineTotal: computeLineItemTotal(i),
      })),
      subtotal: calc.subtotal,
      billDiscountAmount: calc.billDiscountAmount,
      extraChargeAmount: calc.extraChargeAmount,
      roundOffDiff: calc.roundOffDiff,
      grandTotal: calc.grandTotal,
      amountReceived: calc.amountReceived,
      balanceDue: calc.balanceDue,
      status: calc.status,
    };

    const saved = QuickBillStore.saveBill(billPayload, autoSaveProds);
    refreshAutocompleteLists();
    updateNavBadges();
    showToast(`Bill #${saved.billNumber} saved successfully!`);

    if (keepInEditor) {
      currentBill.id = saved.id;
      document.getElementById('editorModeTitle').textContent = `Editing Bill #${saved.billNumber}`;
      document.getElementById('saveBillBtnText').textContent = 'Update Bill';
    } else {
      loadBillIntoEditor(createBlankBill());
    }
    return saved;
  }

  /* ========================================================================
     4. LIVE PRINTABLE BILL PREVIEW RENDERER
     ======================================================================== */
  function bindPreviewToolbarEvents() {
    const settings = QuickBillStore.getSettings();
    const tplSelect = document.getElementById('templateStyleSelect');
    const paperSelect = document.getElementById('paperSizeSelect');
    const colorPicker = document.getElementById('brandColorPicker');
    const wmToggle = document.getElementById('watermarkToggle');

    tplSelect.value = settings.templateStyle || 'modern';
    paperSelect.value = settings.paperSize || 'a4';
    colorPicker.value = settings.brandColor || '#1e40af';
    wmToggle.checked = settings.watermark !== false;

    tplSelect.addEventListener('change', (e) => {
      QuickBillStore.updateSettings({ templateStyle: e.target.value });
      renderLiveBillPreview();
    });

    paperSelect.addEventListener('change', (e) => {
      QuickBillStore.updateSettings({ paperSize: e.target.value });
      renderLiveBillPreview();
    });

    colorPicker.addEventListener('input', (e) => {
      QuickBillStore.updateSettings({ brandColor: e.target.value });
      applyBrandThemeToRoot();
      renderLiveBillPreview();
    });

    wmToggle.addEventListener('change', (e) => {
      QuickBillStore.updateSettings({ watermark: e.target.checked });
      renderLiveBillPreview();
    });
  }

  function renderLiveBillPreview(precalc) {
    const calc = precalc || calculateBillTotals();
    const settings = QuickBillStore.getSettings();
    const sheet = document.getElementById('printableBillArea');
    if (!sheet) return;

    const tpl = settings.templateStyle || 'modern';
    const paper = settings.paperSize || 'a4';
    sheet.className = `invoice-sheet template-${tpl} paper-${paper}`;

    const hasAnyItemDisc = currentBill.items.some((i) => Number(i.disc) > 0);
    const itemsToShow = currentBill.items.filter(
      (i) => (i.name && String(i.name).trim() !== '') || Number(i.price) > 0
    );
    const displayItems = itemsToShow.length
      ? itemsToShow
      : [{ name: 'Sample Product / Item Name', qty: 1, unit: 'pcs', price: 0, disc: 0 }];

    // Build Stamp / Signature HTML
    let stampHtml = '';
    if (settings.stampMode === 'upload' && settings.uploadedStampDataUrl) {
      stampHtml = `<img src="${settings.uploadedStampDataUrl}" alt="Authorised Stamp & Signature" />`;
    } else {
      stampHtml = generateDigitalStampSVG({
        ...settings.stampConfig,
        shopName: settings.shopName,
      });
    }

    // Build UPI QR HTML if UPI ID is configured and toggle is on
    const payableQrAmount = calc.balanceDue > 0 ? calc.balanceDue : calc.grandTotal;
    const upiUri =
      currentBill.showQr && settings.upiId
        ? buildUpiUri(
            settings.upiId,
            settings.upiPayeeName || settings.shopName,
            payableQrAmount,
            currentBill.billNumber,
            settings.upiMerchantCode || ''
          )
        : '';

    const statusBadgeClass = `status-${calc.status}`;
    const custNameDisplay = currentBill.customerName && currentBill.customerName.trim()
      ? escapeHtml(currentBill.customerName)
      : 'Walk-in Cash Customer';

    sheet.innerHTML = `
      ${settings.watermark ? `<div class="bill-watermark">${escapeHtml(settings.shopName || 'INVOICE')}</div>` : ''}
      <div class="bill-inner">
        <!-- 1. SHOP HEADER -->
        <div class="bill-header">
          <div class="shop-brand-col">
            ${settings.logoDataUrl ? `<img src="${settings.logoDataUrl}" class="bill-shop-logo" alt="Shop Logo" />` : ''}
            <div>
              <div class="bill-shop-name">${escapeHtml(settings.shopName || 'YOUR SHOP NAME')}</div>
              ${settings.shopTagline ? `<div class="bill-shop-tagline">${escapeHtml(settings.shopTagline)}</div>` : ''}
              ${settings.shopAddress ? `<div class="bill-shop-address">${escapeHtml(settings.shopAddress)}</div>` : ''}
              <div class="bill-shop-contact">
                ${settings.shopPhone ? `Ph: ${escapeHtml(settings.shopPhone)}` : ''}
                ${settings.shopEmail ? ` | ${escapeHtml(settings.shopEmail)}` : ''}
                ${settings.shopRegNo ? `<br/><span>${escapeHtml(settings.shopRegNo)}</span>` : ''}
              </div>
            </div>
          </div>

          <div class="bill-doc-meta">
            <div class="bill-doc-badge">${escapeHtml(currentBill.docTitle || 'INVOICE')}</div>
            <table class="bill-meta-table">
              <tr>
                <td class="meta-lbl">Bill No:</td>
                <td class="meta-val">${escapeHtml(currentBill.billNumber || 'INV-001')}</td>
              </tr>
              <tr>
                <td class="meta-lbl">Date:</td>
                <td class="meta-val">${escapeHtml(formatDateIN(currentBill.date))}</td>
              </tr>
              <tr>
                <td class="meta-lbl">Mode:</td>
                <td class="meta-val">${escapeHtml(currentBill.paymentMode || 'Cash')}</td>
              </tr>
            </table>
          </div>
        </div>

        <!-- 2. CUSTOMER & STATUS BAR -->
        <div class="bill-customer-bar">
          <div class="bill-to-block">
            <div class="block-caption">Billed To Customer</div>
            <div class="bill-cust-name">${custNameDisplay}</div>
            ${currentBill.customerPhone ? `<div class="bill-cust-sub"><strong>Mobile:</strong> ${escapeHtml(currentBill.customerPhone)}</div>` : ''}
            ${currentBill.customerAddress ? `<div class="bill-cust-sub"><strong>Address:</strong> ${escapeHtml(currentBill.customerAddress)}</div>` : ''}
          </div>
          <div class="bill-payment-pill-box">
            <span class="bill-pay-status status-badge ${statusBadgeClass}">${calc.status}</span>
            ${currentBill.notes ? `<div class="bill-cust-sub" style="margin-top:5px; max-width:220px;"><em>Note: ${escapeHtml(currentBill.notes)}</em></div>` : ''}
          </div>
        </div>

        <!-- 3. LINE ITEMS TABLE -->
        <table class="bill-items-table">
          <thead>
            <tr>
              <th style="width: 38px; text-align:center;">SL</th>
              <th>Product / Item Description</th>
              <th style="width: 82px; text-align:center;">Qty</th>
              <th style="width: 100px; text-align:right;">Price (₹)</th>
              ${hasAnyItemDisc ? `<th style="width: 85px; text-align:right;">Disc (₹)</th>` : ''}
              <th style="width: 115px; text-align:right;">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${displayItems
              .map((item, i) => {
                const lineTot = computeLineItemTotal(item);
                const qtyStr = `${Number(item.qty) || 0} ${item.unit || ''}`.trim();
                return `
                  <tr>
                    <td style="text-align:center;">${i + 1}</td>
                    <td class="item-title">${escapeHtml(item.name || '—')}</td>
                    <td style="text-align:center;">${escapeHtml(qtyStr)}</td>
                    <td class="col-num">${formatCurrency(item.price, false)}</td>
                    ${hasAnyItemDisc ? `<td class="col-num">${Number(item.disc) > 0 ? formatCurrency(item.disc, false) : '—'}</td>` : ''}
                    <td class="col-num" style="font-weight:700;">${formatCurrency(lineTot, false)}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>

        <!-- 4. SUMMARY: AMOUNT IN WORDS + UPI QR + TOTALS -->
        <div class="bill-summary-grid">
          <div class="bill-left-summary">
            <div class="bill-words-box">
              <span class="bill-words-label">Amount in Words</span>
              <div class="bill-words-text">${escapeHtml(numberToIndianWords(calc.grandTotal))}</div>
            </div>

            ${
              upiUri || settings.bankDetails
                ? `
              <div class="bill-qr-and-bank">
                ${
                  upiUri
                    ? `<div class="bill-qr-wrap">
                         <div id="billLiveQrContainer" class="bill-qr-box"></div>
                         <span class="qr-center-pe-badge">पे</span>
                       </div>`
                    : ''
                }
                <div class="bill-qr-caption">
                  ${
                    upiUri
                      ? `<strong>Scan to Pay Exact: ${formatCurrency(payableQrAmount)}</strong>
                         <span style="font-weight:600; color:#0f172a;">Payee: ${escapeHtml(settings.upiPayeeName || settings.shopName || 'Merchant')}</span><br/>
                         <span>UPI ID: <strong>${escapeHtml(settings.upiId)}</strong></span><br/>
                         <span style="font-size:10.5px; color:#64748b;">PhonePe • BHIM • GPay • Paytm</span><br/>`
                      : ''
                  }
                  ${settings.bankDetails ? `<span>${escapeHtml(settings.bankDetails)}</span>` : ''}
                </div>
              </div>
            `
                : ''
            }
          </div>

          <div class="bill-right-totals">
            <table class="bill-totals-table">
              <tr>
                <td class="tot-lbl">Subtotal (${calc.totalQty} Qty):</td>
                <td class="tot-val">${formatCurrency(calc.subtotal)}</td>
              </tr>
              ${
                calc.billDiscountAmount > 0
                  ? `
                <tr>
                  <td class="tot-lbl">Discount ${currentBill.billDiscountType === 'percent' ? `(${currentBill.billDiscountValue}%)` : ''}:</td>
                  <td class="tot-val">- ${formatCurrency(calc.billDiscountAmount)}</td>
                </tr>
              `
                  : ''
              }
              ${
                calc.extraChargeAmount > 0
                  ? `
                <tr>
                  <td class="tot-lbl">${escapeHtml(currentBill.extraChargeLabel || 'Extra Charges')}:</td>
                  <td class="tot-val">+ ${formatCurrency(calc.extraChargeAmount)}</td>
                </tr>
              `
                  : ''
              }
              ${
                Math.abs(calc.roundOffDiff) >= 0.01
                  ? `
                <tr>
                  <td class="tot-lbl">Round Off:</td>
                  <td class="tot-val">${calc.roundOffDiff > 0 ? '+' : ''}${calc.roundOffDiff.toFixed(2)}</td>
                </tr>
              `
                  : ''
              }
              <tr class="grand-total-row">
                <td style="text-align:right;">GRAND TOTAL:</td>
                <td class="tot-val">${formatCurrency(calc.grandTotal)}</td>
              </tr>
              <tr>
                <td class="tot-lbl">Amount Received:</td>
                <td class="tot-val">${formatCurrency(calc.amountReceived)}</td>
              </tr>
              ${
                calc.balanceDue > 0.01
                  ? `
                <tr class="balance-due-row">
                  <td class="tot-lbl">Balance Due:</td>
                  <td class="tot-val">${formatCurrency(calc.balanceDue)}</td>
                </tr>
              `
                  : ''
              }
            </table>
          </div>
        </div>

        <!-- 5. FOOTER: TERMS & AUTHORISED STAMP / SIGNATURE -->
        <div class="bill-footer-grid">
          <div class="bill-terms-col">
            ${
              settings.terms
                ? `
              <div class="bill-terms-title">Terms & Conditions</div>
              <div class="bill-terms-list">${escapeHtml(settings.terms)}</div>
            `
                : ''
            }
          </div>

          <div class="bill-signatory-block">
            <div class="bill-for-shop">For ${escapeHtml(settings.shopName || 'OUR SHOP')}</div>
            <div class="bill-stamp-holder">${stampHtml}</div>
            <div class="bill-sign-line">${escapeHtml(settings.signatoryLabel || 'Authorised Signatory')}</div>
          </div>
        </div>

        ${
          settings.footerGreeting
            ? `<div class="bill-greeting-bar">${escapeHtml(settings.footerGreeting)}</div>`
            : ''
        }
      </div>
    `;

    // Render QR Code inside #billLiveQrContainer if UPI URI exists
    if (upiUri && window.QRCode) {
      const qrBox = document.getElementById('billLiveQrContainer');
      if (qrBox) {
        qrBox.innerHTML = '';
        new window.QRCode(qrBox, {
          text: upiUri,
          width: 86,
          height: 86,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel.H,
        });
      }
    }

    requestAnimationFrame(scaleBillSheetForViewport);
  }

  /* ========================================================================
     5. PDF DOWNLOAD & WHATSAPP SHARE
     ======================================================================== */
  function downloadCurrentBillPdf() {
    const element = document.getElementById('printableBillArea');
    if (!window.html2pdf) {
      window.print();
      return;
    }
    const custSlug = (currentBill.customerName || 'Customer').replace(/[^a-zA-Z0-9]+/g, '-');
    const filename = `${currentBill.billNumber || 'Bill'}-${custSlug}.pdf`;

    showToast('Generating PDF file...');
    resetBillSheetScale();
    const opt = {
      margin: 6,
      filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    };
    window
      .html2pdf()
      .set(opt)
      .from(element)
      .save()
      .then(() => {
        requestAnimationFrame(scaleBillSheetForViewport);
      })
      .catch(() => {
        requestAnimationFrame(scaleBillSheetForViewport);
      });
  }

  function shareCurrentBillOnWhatsApp(billObj) {
    const settings = QuickBillStore.getSettings();
    const targetBill = billObj || {
      ...currentBill,
      ...calculateBillTotals(),
    };

    const itemsLines = (targetBill.items || [])
      .filter((i) => i.name || Number(i.price) > 0)
      .map(
        (i, idx) =>
          `${idx + 1}. *${i.name}* (${i.qty} ${i.unit || ''}) = ${formatCurrency(computeLineItemTotal(i))}`
      )
      .join('\n');

    const msgLines = [
      `*${settings.shopName || 'SHOP BILL'}*`,
      settings.shopPhone ? `Phone: ${settings.shopPhone}` : '',
      `--------------------------------`,
      `*${targetBill.docTitle || 'INVOICE'} No:* ${targetBill.billNumber}`,
      `*Date:* ${formatDateIN(targetBill.date)}`,
      `*Customer:* ${targetBill.customerName || 'Walk-in Customer'}`,
      `--------------------------------`,
      `*Items:*`,
      itemsLines || '1. Retail Items',
      `--------------------------------`,
      `*GRAND TOTAL: ${formatCurrency(targetBill.grandTotal)}*`,
      targetBill.balanceDue > 0
        ? `Paid: ${formatCurrency(targetBill.amountReceived)} | *Balance Due: ${formatCurrency(targetBill.balanceDue)}*`
        : `Payment Status: *PAID (${targetBill.paymentMode})*`,
      settings.upiId ? `\n*Pay via UPI:* ${settings.upiId}` : '',
      `\n${settings.footerGreeting || 'Thank you for shopping with us!'}`,
    ]
      .filter(Boolean)
      .join('\n');

    let phone = String(targetBill.customerPhone || '').replace(/\D/g, '');
    if (phone.length === 10) phone = '91' + phone;

    const waUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msgLines)}`
      : `https://wa.me/?text=${encodeURIComponent(msgLines)}`;
    window.open(waUrl, '_blank', 'noopener');
  }

  /* ========================================================================
     6. AUTOCOMPLETE DATALISTS (PRODUCTS & CUSTOMERS)
     ======================================================================== */
  function refreshAutocompleteLists() {
    const state = QuickBillStore.getState();

    const prodDatalist = document.getElementById('savedProductsList');
    if (prodDatalist) {
      prodDatalist.innerHTML = state.products
        .map((p) => `<option value="${escapeHtml(p.name)}">₹${p.price} / ${p.unit || 'pcs'}</option>`)
        .join('');
    }

    const custNameList = document.getElementById('savedCustomersNameList');
    const custPhoneList = document.getElementById('savedCustomersPhoneList');
    if (custNameList) {
      custNameList.innerHTML = state.customers
        .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.phone || '')}</option>`)
        .join('');
    }
    if (custPhoneList) {
      custPhoneList.innerHTML = state.customers
        .filter((c) => c.phone)
        .map((c) => `<option value="${escapeHtml(c.phone)}">${escapeHtml(c.name)}</option>`)
        .join('');
    }
  }

  /* ========================================================================
     7. SAVED BILLS HISTORY TAB
     ======================================================================== */
  function bindHistoryEvents() {
    document.getElementById('historySearchInput').addEventListener('input', renderHistoryTable);
    document.getElementById('historyStatusFilter').addEventListener('change', renderHistoryTable);
    document.getElementById('historyDateFilter').addEventListener('change', renderHistoryTable);
    document.getElementById('clearHistoryFiltersBtn').addEventListener('click', () => {
      document.getElementById('historySearchInput').value = '';
      document.getElementById('historyStatusFilter').value = 'all';
      document.getElementById('historyDateFilter').value = '';
      renderHistoryTable();
    });
    document.getElementById('exportBillsCsvBtn').addEventListener('click', () => {
      QuickBillStore.exportBillsToCsv();
    });
  }

  function renderHistoryTable() {
    const bills = QuickBillStore.getState().bills;
    const q = (document.getElementById('historySearchInput').value || '').toLowerCase().trim();
    const statusFilter = document.getElementById('historyStatusFilter').value;
    const dateFilter = document.getElementById('historyDateFilter').value;

    // Update Summary KPIs across all bills
    let totalRev = 0;
    let totalCol = 0;
    let totalPend = 0;
    bills.forEach((b) => {
      totalRev += Number(b.grandTotal) || 0;
      totalCol += Number(b.amountReceived) || 0;
      totalPend += Number(b.balanceDue) || 0;
    });

    document.getElementById('statTotalBills').textContent = bills.length;
    document.getElementById('statTotalRevenue').textContent = formatCurrency(totalRev);
    document.getElementById('statTotalCollected').textContent = formatCurrency(totalCol);
    document.getElementById('statTotalPending').textContent = formatCurrency(totalPend);

    const filtered = bills.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (dateFilter && b.date !== dateFilter) return false;
      if (q) {
        const hay = [
          b.billNumber,
          b.customerName,
          b.customerPhone,
          ...(b.items || []).map((i) => i.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('historyTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center text-muted" style="padding: 32px;">
            No saved bills match your search. Click <strong>+ Create New Bill</strong> to generate a bill.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map((b) => {
        const itemsPreview = (b.items || [])
          .map((i) => `${i.name} (${i.qty})`)
          .slice(0, 2)
          .join(', ') + ((b.items || []).length > 2 ? ` +${b.items.length - 2} more` : '');

        return `
          <tr>
            <td><strong style="font-family:'JetBrains Mono',monospace;">${escapeHtml(b.billNumber)}</strong></td>
            <td>${escapeHtml(formatDateIN(b.date))}</td>
            <td>
              <strong>${escapeHtml(b.customerName || 'Walk-in Customer')}</strong>
              ${b.customerPhone ? `<div class="text-sm text-muted">${escapeHtml(b.customerPhone)}</div>` : ''}
            </td>
            <td class="text-sm">${escapeHtml(itemsPreview)}</td>
            <td class="text-right"><strong style="font-family:'JetBrains Mono',monospace;">${formatCurrency(b.grandTotal)}</strong></td>
            <td class="text-right" style="font-family:'JetBrains Mono',monospace; color:${b.balanceDue > 0 ? '#dc2626' : '#64748b'};">
              ${formatCurrency(b.balanceDue || 0)}
            </td>
            <td><span class="status-badge status-${b.status}">${b.status}</span></td>
            <td class="text-right">
              <div class="btn-row" style="justify-content:flex-end; gap:5px;">
                <button type="button" class="btn btn-outline btn-xs" data-action="view-print" data-id="${b.id}">View / Print</button>
                <button type="button" class="btn btn-whatsapp btn-xs" data-action="wa" data-id="${b.id}">WhatsApp</button>
                <button type="button" class="btn btn-ghost btn-xs text-danger" data-action="delete" data-id="${b.id}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const action = e.currentTarget.dataset.action;
        const found = QuickBillStore.getState().bills.find((b) => b.id === id);
        if (!found) return;

        if (action === 'view-print') {
          loadBillIntoEditor(found);
          switchTab('billing');
        } else if (action === 'wa') {
          shareCurrentBillOnWhatsApp(found);
        } else if (action === 'delete') {
          if (confirm(`Delete Bill #${found.billNumber}?`)) {
            QuickBillStore.deleteBill(id);
            updateNavBadges();
            renderHistoryTable();
            showToast('Bill deleted');
          }
        }
      });
    });
  }

  /* ========================================================================
     8. SAVED PRODUCT RATE LIST TAB (NO STOCK MANAGEMENT)
     ======================================================================== */
  function bindProductRateEvents() {
    const form = document.getElementById('productRateForm');
    const cancelBtn = document.getElementById('cancelProductEditBtn');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('editProductId').value;
      const name = document.getElementById('prodNameInput').value;
      const price = document.getElementById('prodPriceInput').value;
      const unit = document.getElementById('prodUnitInput').value;
      const category = document.getElementById('prodCategoryInput').value;

      QuickBillStore.upsertProductRate({ id: id || undefined, name, price, unit, category }, true);
      form.reset();
      document.getElementById('editProductId').value = '';
      document.getElementById('productFormTitle').textContent = 'Add / Update Product Rate';
      cancelBtn.classList.add('hidden');

      refreshAutocompleteLists();
      updateNavBadges();
      renderProductsTable();
      showToast('Product rate saved!');
    });

    cancelBtn.addEventListener('click', () => {
      form.reset();
      document.getElementById('editProductId').value = '';
      document.getElementById('productFormTitle').textContent = 'Add / Update Product Rate';
      cancelBtn.classList.add('hidden');
    });

    document.getElementById('productSearchInput').addEventListener('input', renderProductsTable);
  }

  function renderProductsTable() {
    const products = QuickBillStore.getState().products;
    const q = (document.getElementById('productSearchInput').value || '').toLowerCase().trim();
    const filtered = products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q)
    );

    const tbody = document.getElementById('productsTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="text-center text-muted" style="padding: 28px;">
            No saved products found. Add items on the left or create a bill to auto-save items.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (p) => `
        <tr>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td>${escapeHtml(p.unit || 'pcs')}</td>
          <td class="text-right"><strong style="font-family:'JetBrains Mono',monospace;">${formatCurrency(p.price)}</strong></td>
          <td class="text-muted">${escapeHtml(p.category || '—')}</td>
          <td class="text-right">
            <button type="button" class="btn btn-outline btn-xs" data-edit-prod="${p.id}">Edit</button>
            <button type="button" class="btn btn-ghost btn-xs text-danger" data-del-prod="${p.id}">Remove</button>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('[data-edit-prod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = QuickBillStore.getState().products.find((p) => p.id === btn.dataset.editProd);
        if (!prod) return;
        document.getElementById('editProductId').value = prod.id;
        document.getElementById('prodNameInput').value = prod.name;
        document.getElementById('prodPriceInput').value = prod.price;
        document.getElementById('prodUnitInput').value = prod.unit || 'pcs';
        document.getElementById('prodCategoryInput').value = prod.category || '';
        document.getElementById('productFormTitle').textContent = 'Edit Product Rate';
        document.getElementById('cancelProductEditBtn').classList.remove('hidden');
      });
    });

    tbody.querySelectorAll('[data-del-prod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        QuickBillStore.deleteProductRate(btn.dataset.delProd);
        refreshAutocompleteLists();
        updateNavBadges();
        renderProductsTable();
        showToast('Removed from Rate List');
      });
    });
  }

  /* ========================================================================
     9. CUSTOMERS TAB
     ======================================================================== */
  function bindCustomerEvents() {
    document.getElementById('customerSearchInput').addEventListener('input', renderCustomersTable);
  }

  function renderCustomersTable() {
    const { customers, bills } = QuickBillStore.getState();
    const q = (document.getElementById('customerSearchInput').value || '').toLowerCase().trim();

    const filtered = customers.filter(
      (c) =>
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
    );

    const tbody = document.getElementById('customersTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center text-muted" style="padding: 28px;">
            No saved customers yet. Customers are saved automatically when you generate bills.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map((c) => {
        const custBills = bills.filter(
          (b) =>
            (c.phone && b.customerPhone === c.phone) ||
            (c.name && (b.customerName || '').toLowerCase() === c.name.toLowerCase())
        );
        const totalPurchased = custBills.reduce((acc, b) => acc + (Number(b.grandTotal) || 0), 0);
        const totalDue = custBills.reduce((acc, b) => acc + (Number(b.balanceDue) || 0), 0);

        return `
          <tr>
            <td><strong>${escapeHtml(c.name)}</strong></td>
            <td>${escapeHtml(c.phone || '—')}</td>
            <td class="text-muted">${escapeHtml(c.address || '—')}</td>
            <td class="text-center">${custBills.length}</td>
            <td class="text-right" style="font-family:'JetBrains Mono',monospace;">${formatCurrency(totalPurchased)}</td>
            <td class="text-right" style="font-family:'JetBrains Mono',monospace; font-weight:700; color:${totalDue > 0 ? '#dc2626' : '#059669'};">
              ${formatCurrency(totalDue)}
            </td>
            <td class="text-right">
              <button type="button" class="btn btn-primary btn-xs" data-bill-cust="${c.id}">+ New Bill</button>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-bill-cust]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cust = QuickBillStore.getState().customers.find((c) => c.id === btn.dataset.billCust);
        if (!cust) return;
        const fresh = createBlankBill();
        fresh.customerName = cust.name;
        fresh.customerPhone = cust.phone;
        fresh.customerAddress = cust.address;
        loadBillIntoEditor(fresh);
        switchTab('billing');
      });
    });
  }

  /* ========================================================================
     10. SHOP SETTINGS, LOGO & DIGITAL STAMP STUDIO
     ======================================================================== */
  function populateSettingsForm() {
    const s = QuickBillStore.getSettings();
    document.getElementById('setShopName').value = s.shopName || '';
    document.getElementById('setShopTagline').value = s.shopTagline || '';
    document.getElementById('setShopAddress').value = s.shopAddress || '';
    document.getElementById('setShopPhone').value = s.shopPhone || '';
    document.getElementById('setShopEmail').value = s.shopEmail || '';
    document.getElementById('setShopRegNo').value = s.shopRegNo || '';
    document.getElementById('setInvoicePrefix').value = s.invoicePrefix || 'INV-';

    document.getElementById('setUpiId').value = s.upiId || '';
    document.getElementById('setUpiPayeeName').value = s.upiPayeeName || '';
    document.getElementById('setBankDetails').value = s.bankDetails || '';
    const statusBadge = document.getElementById('upiDecodeStatusBadge');
    if (statusBadge) {
      statusBadge.textContent = s.upiId
        ? `✓ Dynamic Exact-Amount QR Active (${s.upiId})`
        : 'Upload QR screenshot or enter UPI ID below';
      statusBadge.style.color = s.upiId ? '#059669' : '#64748b';
      statusBadge.style.fontWeight = s.upiId ? '700' : '500';
    }

    const sc = s.stampConfig || {};
    document.getElementById('stampShape').value = sc.shape || 'round';
    document.getElementById('stampColor').value = sc.color || '#1d4ed8';
    document.getElementById('stampSignText').value = sc.signText || '';
    document.getElementById('stampTopText').value = sc.topText || '';
    document.getElementById('stampCenterText').value = sc.centerText || 'AUTHORISED';
    document.getElementById('stampBottomText').value = sc.bottomText || 'PROPRIETOR';

    document.getElementById('setTerms').value = s.terms || '';
    document.getElementById('setFooterGreeting').value = s.footerGreeting || '';
    document.getElementById('setSignatoryLabel').value = s.signatoryLabel || 'Authorised Signatory';
    document.getElementById('setAppPin').value = s.appPin || '';

    renderSettingsLogoPreview(s.logoDataUrl);
    toggleStampModeUI(s.stampMode || 'generator');
    renderSettingsStampPreview();
  }

  function renderSettingsLogoPreview(dataUrl) {
    const frame = document.getElementById('settingsLogoPreview');
    if (!frame) return;
    if (dataUrl) {
      frame.innerHTML = `<img src="${dataUrl}" alt="Shop Logo" />`;
    } else {
      frame.innerHTML = `<span class="placeholder-text">No Logo</span>`;
    }
  }

  function toggleStampModeUI(mode) {
    document.querySelectorAll('[data-stamp-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.stampMode === mode);
    });
    document.getElementById('stampGeneratorControls').classList.toggle('hidden', mode !== 'generator');
    document.getElementById('stampUploadControls').classList.toggle('hidden', mode !== 'upload');
  }

  function renderSettingsStampPreview() {
    const s = QuickBillStore.getSettings();
    const box = document.getElementById('settingsStampPreviewContainer');
    if (!box) return;

    if (s.stampMode === 'upload' && s.uploadedStampDataUrl) {
      box.innerHTML = `<img src="${s.uploadedStampDataUrl}" alt="Uploaded Stamp" />`;
    } else {
      box.innerHTML = generateDigitalStampSVG({
        shape: document.getElementById('stampShape').value,
        color: document.getElementById('stampColor').value,
        signText: document.getElementById('stampSignText').value,
        topText: document.getElementById('stampTopText').value,
        centerText: document.getElementById('stampCenterText').value,
        bottomText: document.getElementById('stampBottomText').value,
        shopName: document.getElementById('setShopName').value || s.shopName,
      });
    }
  }

  function collectSettingsFromForm() {
    const s = QuickBillStore.getSettings();
    const activeStampModeBtn = document.querySelector('[data-stamp-mode].active');
    const stampMode = activeStampModeBtn ? activeStampModeBtn.dataset.stampMode : s.stampMode;

    return {
      shopName: document.getElementById('setShopName').value.trim() || 'MY SHOP',
      shopTagline: document.getElementById('setShopTagline').value.trim(),
      shopAddress: document.getElementById('setShopAddress').value.trim(),
      shopPhone: document.getElementById('setShopPhone').value.trim(),
      shopEmail: document.getElementById('setShopEmail').value.trim(),
      shopRegNo: document.getElementById('setShopRegNo').value.trim(),
      invoicePrefix: document.getElementById('setInvoicePrefix').value.trim() || 'INV-',
      upiId: document.getElementById('setUpiId').value.trim(),
      upiPayeeName: document.getElementById('setUpiPayeeName').value.trim(),
      bankDetails: document.getElementById('setBankDetails').value.trim(),
      stampMode,
      stampConfig: {
        shape: document.getElementById('stampShape').value,
        color: document.getElementById('stampColor').value,
        signText: document.getElementById('stampSignText').value.trim(),
        topText: document.getElementById('stampTopText').value.trim(),
        centerText: document.getElementById('stampCenterText').value.trim(),
        bottomText: document.getElementById('stampBottomText').value.trim(),
      },
      terms: document.getElementById('setTerms').value,
      footerGreeting: document.getElementById('setFooterGreeting').value.trim(),
      signatoryLabel: document.getElementById('setSignatoryLabel').value.trim() || 'Authorised Signatory',
      appPin: document.getElementById('setAppPin').value.trim() || 'demo1234',
    };
  }

  async function saveAllSettingsFromForm(silent = false) {
    QuickBillStore.updateSettings(collectSettingsFromForm(), true);
    applyBrandThemeToRoot();
    renderSettingsStampPreview();
    renderLiveBillPreview();
    if (!silent) {
      if (QuickBillStore.isCloudConfigured()) {
        showToast('Saving & syncing your Business Profile to your private cloud...');
        await QuickBillStore.pushToGitHub(false);
      } else {
        showToast('✓ Business Profile saved locally in your browser!');
      }
    }
  }

  function bindSettingsEvents() {
    document.getElementById('saveSettingsTopBtn').addEventListener('click', () => saveAllSettingsFromForm(false));
    document.getElementById('shopSettingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      saveAllSettingsFromForm(false);
    });

    // Real-time auto-save & cloud sync whenever any setting input changes
    const settingsFormEl = document.getElementById('shopSettingsForm');
    if (settingsFormEl) {
      settingsFormEl.addEventListener('input', (e) => {
        if (e.target && e.target.type === 'file') return;
        QuickBillStore.updateSettings(collectSettingsFromForm(), true);
        applyBrandThemeToRoot();
        renderSettingsStampPreview();
        renderLiveBillPreview();
      });
    }

    // Live update stamp preview when stamp generator fields change
    ['stampShape', 'stampColor', 'stampSignText', 'stampTopText', 'stampCenterText', 'stampBottomText', 'setShopName'].forEach(
      (id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', renderSettingsStampPreview);
      }
    );

    document.querySelectorAll('[data-stamp-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.stampMode;
        QuickBillStore.updateSettings({ stampMode: mode });
        toggleStampModeUI(mode);
        renderSettingsStampPreview();
      });
    });

    // Logo Upload
    document.getElementById('logoUploadInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 320, 320);
        QuickBillStore.updateSettings({ logoDataUrl: dataUrl });
        renderSettingsLogoPreview(dataUrl);
        applyBrandThemeToRoot();
        renderLiveBillPreview();
        showToast('Shop logo uploaded!');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('removeLogoBtn').addEventListener('click', () => {
      QuickBillStore.updateSettings({ logoDataUrl: '' });
      renderSettingsLogoPreview('');
      applyBrandThemeToRoot();
      renderLiveBillPreview();
      showToast('Logo removed');
    });

    // Upload Existing UPI QR Code Image -> Auto-Detect UPI ID & Merchant Details for Dynamic Exact-Amount QR
    async function handleUpiQrImageFile(file) {
      if (!file) return;
      try {
        const decoded = await decodeUpiQrFromImageFile(file);
        const currentSettings = QuickBillStore.getSettings();
        const newPayee = decoded.payeeName || currentSettings.upiPayeeName || currentSettings.shopName;

        QuickBillStore.updateSettings({
          upiId: decoded.upiId,
          upiPayeeName: newPayee,
          upiMerchantCode: decoded.merchantCode || '',
        });

        populateSettingsForm();
        currentBill.showQr = true;
        const qrCheck = document.getElementById('showQrOnBillToggle');
        if (qrCheck) qrCheck.checked = true;
        renderLiveBillPreview();
        showToast(`UPI QR Decoded! (${decoded.upiId}) — Exact bill amount QR is now active!`);
      } catch (err) {
        showToast(err.message || 'Could not read UPI QR image', 'error');
      }
    }

    const upiQrInput = document.getElementById('upiQrImageUploadInput');
    if (upiQrInput) {
      upiQrInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        handleUpiQrImageFile(file);
        e.target.value = '';
      });
    }

    const quickUpiQrInput = document.getElementById('quickUpiQrUploadInput');
    if (quickUpiQrInput) {
      quickUpiQrInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        handleUpiQrImageFile(file);
        e.target.value = '';
      });
    }

    // Uploaded Stamp/Signature Image
    document.getElementById('stampUploadInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 400, 240);
        QuickBillStore.updateSettings({ stampMode: 'upload', uploadedStampDataUrl: dataUrl });
        toggleStampModeUI('upload');
        renderSettingsStampPreview();
        renderLiveBillPreview();
        showToast('Stamp / Signature image uploaded!');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('removeUploadedStampBtn').addEventListener('click', () => {
      QuickBillStore.updateSettings({ uploadedStampDataUrl: '', stampMode: 'generator' });
      toggleStampModeUI('generator');
      renderSettingsStampPreview();
      renderLiveBillPreview();
      showToast('Switched to Digital Stamp Maker');
    });

    // Backup & Restore JSON
    document.getElementById('downloadBackupBtn').addEventListener('click', () => {
      QuickBillStore.exportBackupJson();
      showToast('Backup file downloaded');
    });

    document.getElementById('restoreBackupInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          QuickBillStore.importBackupJson(ev.target.result);
          populateSettingsForm();
          applyBrandThemeToRoot();
          refreshAutocompleteLists();
          updateNavBadges();
          renderLiveBillPreview();
          showToast('Backup restored successfully!');
        } catch (err) {
          showToast('Invalid backup JSON file', 'error');
        }
      };
      reader.readAsText(file);
    });
  }

  /* ========================================================================
     11. PRIVATE GITHUB REPOSITORY CLOUD SYNC MODAL
     ======================================================================== */
  function bindCloudSyncEvents() {
    const modal = document.getElementById('cloudSyncModal');
    const openBtn = document.getElementById('cloudSyncBtn');
    const closeBtn = document.getElementById('closeSyncModalBtn');
    const form = document.getElementById('githubSyncForm');

    function populateSyncModal() {
      const cfg = QuickBillStore.getSyncConfig();
      document.getElementById('ghRepoInput').value = cfg.repo || '';
      document.getElementById('ghTokenInput').value = cfg.token || '';
      document.getElementById('ghBranchInput').value = cfg.branch || 'main';
      document.getElementById('ghFilePathInput').value = cfg.filePath || 'data/shop-billing-db.json';
      document.getElementById('autoCloudSyncToggle').checked = cfg.autoSync !== false;

      const modeLbl = document.getElementById('modalSyncModeLabel');
      const timeLbl = document.getElementById('modalLastSyncedTime');
      if (QuickBillStore.isCloudConfigured()) {
        modeLbl.textContent = `Private GitHub Repo (${cfg.repo})`;
        timeLbl.textContent = cfg.lastSyncedAt
          ? `Last synced: ${new Date(cfg.lastSyncedAt).toLocaleString('en-IN')}`
          : '';
      } else {
        modeLbl.textContent = 'Local Browser Storage';
        timeLbl.textContent = 'Not connected to GitHub yet';
      }
    }

    openBtn.addEventListener('click', () => {
      populateSyncModal();
      modal.classList.remove('hidden');
    });

    const quickSyncBtn = document.getElementById('quickSyncBtn');
    if (quickSyncBtn) {
      quickSyncBtn.addEventListener('click', async () => {
        showToast('Syncing Business Profile across all devices...');
        const ok = await QuickBillStore.pullFromGitHub(true);
        await QuickBillStore.pushToGitHub(false);
        if (ok) refreshEntireUiFromStore();
      });
    }

    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      QuickBillStore.saveSyncConfig({
        repo: document.getElementById('ghRepoInput').value.trim(),
        token: document.getElementById('ghTokenInput').value.trim(),
        branch: document.getElementById('ghBranchInput').value.trim() || 'main',
        filePath: document.getElementById('ghFilePathInput').value.trim() || 'data/shop-billing-db.json',
        autoSync: document.getElementById('autoCloudSyncToggle').checked,
      });
      populateSyncModal();
      showToast('Private GitHub Sync settings saved!');
    });

    document.getElementById('pushToCloudNowBtn').addEventListener('click', async () => {
      form.dispatchEvent(new Event('submit'));
      await QuickBillStore.pushToGitHub(false);
      populateSyncModal();
    });

    document.getElementById('pullFromCloudNowBtn').addEventListener('click', async () => {
      form.dispatchEvent(new Event('submit'));
      const ok = await QuickBillStore.pullFromGitHub(false);
      if (ok) {
        populateSyncModal();
        populateSettingsForm();
        applyBrandThemeToRoot();
        refreshAutocompleteLists();
        updateNavBadges();
        renderLiveBillPreview();
      }
    });
  }

  // Launch Application
  initApp();
});
