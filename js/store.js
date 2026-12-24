/* ==========================================================================
   QuickBill Pro — Local-First Storage & Optional Private GitHub Sync Engine
   Public Portfolio Edition (Zero hardcoded secrets or credentials)
   ========================================================================== */

const QuickBillStore = (() => {
  const STORAGE_KEY = 'quickbill_pro_portfolio_db_v1';
  const SYNC_CONFIG_KEY = 'quickbill_pro_portfolio_gh_sync_v1';

  const DEFAULT_DEMO_PIN = 'demo1234';
  const DEFAULT_SHOP_NAME = 'SUNRISE RETAIL & ELECTRONICS';

  const defaultState = {
    settings: {
      shopName: DEFAULT_SHOP_NAME,
      shopTagline: 'Quality Retail, Accessories & Repair Services',
      shopAddress: '42, Market Square, Station Road\nKolkata - 700001 (Demo Address)',
      shopPhone: '+91 98000 00000',
      shopEmail: 'hello@sunriseretail.example',
      shopRegNo: 'DEMO-REG-2026',
      invoicePrefix: 'INV-',
      nextInvoiceSeq: 2,
      logoDataUrl: '',
      upiId: 'demo-merchant@upi',
      upiPayeeName: 'Sunrise Retail Store',
      upiMerchantCode: '',
      bankDetails: '',
      stampMode: 'generator', // 'generator' | 'upload'
      uploadedStampDataUrl: '',
      stampConfig: {
        shape: 'round',
        color: '#1d4ed8',
        signText: 'Authorised',
        topText: 'SUNRISE RETAIL',
        centerText: 'VERIFIED',
        bottomText: 'PROPRIETOR',
      },
      terms: '1. Goods once sold will not be taken back or exchanged.\n2. Please verify items and amounts at the time of delivery.\n3. All disputes subject to local jurisdiction only.',
      footerGreeting: 'Thank You for Your Business! Visit Again.',
      signatoryLabel: 'Authorised Signatory',
      brandColor: '#1e40af',
      templateStyle: 'modern',
      paperSize: 'a4',
      watermark: true,
      appPin: DEFAULT_DEMO_PIN,
    },
    products: [
      { id: 'p1', name: 'Wireless Bluetooth Earbuds', price: 1299, unit: 'pcs', category: 'Audio' },
      { id: 'p2', name: 'Fast USB-C Charging Cable (1.5m)', price: 299, unit: 'pcs', category: 'Accessories' },
      { id: 'p3', name: '65W PD Wall Charger Adapter', price: 999, unit: 'pcs', category: 'Accessories' },
      { id: 'p4', name: 'Screen Guard Installation Service', price: 150, unit: 'service', category: 'Service' },
      { id: 'p5', name: 'Silicone Protective Case', price: 249, unit: 'pcs', category: 'Accessories' },
    ],
    customers: [
      { id: 'c1', name: 'Aarav Sen (Demo Customer)', phone: '9000000001', address: 'Salt Lake, Kolkata' },
    ],
    bills: [
      {
        id: 'bill_demo_1',
        docTitle: 'INVOICE',
        billNumber: 'INV-001',
        date: '2026-10-15',
        customerName: 'Aarav Sen (Demo Customer)',
        customerPhone: '9000000001',
        customerAddress: 'Salt Lake, Kolkata',
        items: [
          { id: 'i1', name: 'Wireless Bluetooth Earbuds', qty: 1, unit: 'pcs', price: 1299, disc: 0 },
          { id: 'i2', name: 'Fast USB-C Charging Cable (1.5m)', qty: 2, unit: 'pcs', price: 299, disc: 5 },
        ],
        subtotal: 1867.1,
        billDiscountType: 'flat',
        billDiscountValue: 67,
        billDiscountAmount: 67,
        extraChargeLabel: 'Delivery / Packing',
        extraChargeAmount: 0,
        grandTotal: 1800,
        amountReceived: 1800,
        balanceDue: 0,
        paymentMode: 'UPI / QR',
        status: 'PAID',
        roundOff: true,
        showQr: true,
        notes: 'Sample demo invoice — feel free to edit, print, or download as PDF.',
        createdAt: '2026-10-15T10:30:00.000Z',
        updatedAt: '2026-10-15T10:30:00.000Z',
      },
    ],
    updatedAt: '2026-10-15T10:30:00.000Z',
  };

  let state = loadLocalState();
  let syncConfig = loadSyncConfig();
  let syncTimer = null;
  let isPushing = false;

  function isCustomizedProfile(st) {
    if (!st || !st.settings) return false;
    const s = st.settings;
    if (s.shopName && s.shopName.trim() !== '' && s.shopName.trim() !== DEFAULT_SHOP_NAME) return true;
    if (s.logoDataUrl || s.uploadedStampDataUrl) return true;
    if (Array.isArray(st.bills) && st.bills.length > 0) return true;
    if (Array.isArray(st.products) && st.products.length > 2) return true;
    if (s.shopPhone && s.shopPhone.trim() !== '+91 98000 00000') return true;
    return false;
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      const mergedSettings = {
        ...structuredClone(defaultState.settings),
        ...(parsed.settings || {}),
        stampConfig: {
          ...structuredClone(defaultState.settings.stampConfig),
          ...((parsed.settings && parsed.settings.stampConfig) || {}),
        },
      };
      if (!mergedSettings.appPin || !mergedSettings.appPin.trim()) {
        mergedSettings.appPin = DEFAULT_DEMO_PIN;
      }
      return {
        ...structuredClone(defaultState),
        ...parsed,
        settings: mergedSettings,
        products: Array.isArray(parsed.products) ? parsed.products : [],
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
      };
    } catch (e) {
      console.error('Failed to load state from localStorage:', e);
      return structuredClone(defaultState);
    }
  }

  function saveLocalState(triggerCloud = true) {
    state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Local storage quota error:', e);
      QuickBillUtils.showToast('Storage warning: Image may be too large.', 'error');
    }

    if (triggerCloud && syncConfig.autoSync && isCloudConfigured()) {
      scheduleCloudPush();
    }
  }

  function loadSyncConfig() {
    const fallback = {
      repo: '',
      token: '',
      branch: 'main',
      filePath: 'data/shop-billing-db.json',
      autoSync: false,
      lastSyncedAt: '',
      lastSha: '',
    };
    try {
      const raw = localStorage.getItem(SYNC_CONFIG_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        ...fallback,
        ...parsed,
        repo: (parsed.repo || '').trim(),
        token: (parsed.token || '').trim(),
      };
    } catch {
      return fallback;
    }
  }

  function saveSyncConfig(newCfg) {
    syncConfig = {
      ...syncConfig,
      ...newCfg,
      repo: (newCfg.repo !== undefined ? newCfg.repo : syncConfig.repo || '').trim(),
      token: (newCfg.token !== undefined ? newCfg.token : syncConfig.token || '').trim(),
    };
    localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(syncConfig));
  }

  function isCloudConfigured() {
    return Boolean(syncConfig.repo && syncConfig.token);
  }

  function getState() {
    return state;
  }

  function getSettings() {
    return state.settings;
  }

  function updateSettings(partialSettings, triggerCloud = true) {
    state.settings = {
      ...state.settings,
      ...partialSettings,
      stampConfig: {
        ...state.settings.stampConfig,
        ...(partialSettings.stampConfig || {}),
      },
    };
    if (!state.settings.appPin || !String(state.settings.appPin).trim()) {
      state.settings.appPin = DEFAULT_DEMO_PIN;
    }
    saveLocalState(triggerCloud);
    return state.settings;
  }

  function peekNextBillNumber() {
    const prefix = state.settings.invoicePrefix || 'INV-';
    const seq = Number(state.settings.nextInvoiceSeq) || (state.bills.length + 1);
    return `${prefix}${String(seq).padStart(3, '0')}`;
  }

  function upsertProductRate({ id, name, price, unit = 'pcs', category = '' }, saveImmediately = true) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    const numPrice = Number(price) || 0;

    let existing = id
      ? state.products.find((p) => p.id === id)
      : state.products.find((p) => p.name.toLowerCase() === cleanName.toLowerCase());

    if (existing) {
      existing.name = cleanName;
      existing.price = numPrice;
      existing.unit = unit || existing.unit || 'pcs';
      if (category !== undefined) existing.category = category;
      existing.updatedAt = new Date().toISOString();
    } else {
      existing = {
        id: 'prd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: cleanName,
        price: numPrice,
        unit: unit || 'pcs',
        category: category || '',
        updatedAt: new Date().toISOString(),
      };
      state.products.unshift(existing);
    }

    if (saveImmediately) saveLocalState(true);
    return existing;
  }

  function deleteProductRate(id) {
    state.products = state.products.filter((p) => p.id !== id);
    saveLocalState(true);
  }

  function upsertCustomer({ name, phone, address }, saveImmediately = false) {
    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanAddr = String(address || '').trim();

    if (!cleanName && !cleanPhone) return null;
    if (cleanName.toLowerCase().includes('walk-in') && !cleanPhone) return null;

    let existing = null;
    if (cleanPhone) {
      existing = state.customers.find((c) => c.phone === cleanPhone);
    }
    if (!existing && cleanName) {
      existing = state.customers.find((c) => c.name.toLowerCase() === cleanName.toLowerCase());
    }

    if (existing) {
      if (cleanName) existing.name = cleanName;
      if (cleanPhone) existing.phone = cleanPhone;
      if (cleanAddr) existing.address = cleanAddr;
      existing.updatedAt = new Date().toISOString();
    } else {
      existing = {
        id: 'cust_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: cleanName || 'Customer',
        phone: cleanPhone,
        address: cleanAddr,
        updatedAt: new Date().toISOString(),
      };
      state.customers.unshift(existing);
    }

    if (saveImmediately) saveLocalState(true);
    return existing;
  }

  function saveBill(billData, autoSaveProducts = true) {
    const isExistingIndex = state.bills.findIndex((b) => b.id === billData.id);
    const now = new Date().toISOString();

    const record = {
      ...billData,
      id: billData.id || 'bill_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      updatedAt: now,
      createdAt: billData.createdAt || now,
    };

    if (isExistingIndex >= 0) {
      state.bills[isExistingIndex] = record;
    } else {
      state.bills.unshift(record);
      const expectedNo = peekNextBillNumber();
      if (record.billNumber === expectedNo) {
        state.settings.nextInvoiceSeq = (Number(state.settings.nextInvoiceSeq) || 1) + 1;
      } else {
        state.settings.nextInvoiceSeq = Math.max(
          Number(state.settings.nextInvoiceSeq) || 1,
          state.bills.length + 1
        );
      }
    }

    if (autoSaveProducts && Array.isArray(record.items)) {
      record.items.forEach((item) => {
        if (item.name && String(item.name).trim() && Number(item.price) > 0) {
          upsertProductRate(
            { name: item.name, price: item.price, unit: item.unit || 'pcs' },
            false
          );
        }
      });
    }

    upsertCustomer(
      {
        name: record.customerName,
        phone: record.customerPhone,
        address: record.customerAddress,
      },
      false
    );

    saveLocalState(true);
    return record;
  }

  function deleteBill(billId) {
    state.bills = state.bills.filter((b) => b.id !== billId);
    saveLocalState(true);
  }

  /* ========================================================================
     UTF-8 Base64 Helpers for GitHub Contents API
     ======================================================================== */
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const cleanB64 = String(b64 || '').replace(/\s/g, '');
    const binary = atob(cleanB64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function mergeCollectionsById(remoteArr = [], localArr = [], keyField = 'id') {
    const map = new Map();
    [...remoteArr, ...localArr].forEach((item) => {
      if (!item) return;
      const k = item[keyField] || item.name || JSON.stringify(item);
      const prev = map.get(k);
      if (!prev) {
        map.set(k, item);
      } else {
        const tNew = new Date(item.updatedAt || item.createdAt || 0).getTime();
        const tOld = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
        if (tNew >= tOld) map.set(k, item);
      }
    });
    return Array.from(map.values());
  }

  /* ========================================================================
     Private GitHub Repository 2-Way Cloud Sync
     ======================================================================== */
  function updateSyncUiIndicator(status, label) {
    const dot = document.getElementById('syncStatusDot');
    const txt = document.getElementById('syncStatusText');
    if (dot) {
      dot.className = 'sync-dot ' + (status || '');
    }
    if (txt && label) {
      txt.textContent = label;
    }
  }

  function scheduleCloudPush() {
    if (syncTimer) clearTimeout(syncTimer);
    updateSyncUiIndicator('syncing', 'Syncing...');
    syncTimer = setTimeout(() => {
      pushToGitHub(true);
    }, 800);
  }

  function getGitHubApiDetails() {
    const repo = (syncConfig.repo || '')
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '');
    const branch = (syncConfig.branch || 'main').trim();
    const path = (syncConfig.filePath || 'data/shop-billing-db.json').trim().replace(/^\/+/, '');
    const token = (syncConfig.token || '').trim();
    const apiUrl = `https://api.github.com/repos/${repo}/contents/${path}`;
    return { repo, branch, path, token, apiUrl };
  }

  async function pushToGitHub(silent = false) {
    if (!isCloudConfigured()) return false;
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }

    isPushing = true;
    updateSyncUiIndicator('syncing', 'Syncing...');
    const { branch, token, apiUrl } = getGitHubApiDetails();

    try {
      let currentSha = '';
      const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      });

      if (getRes.ok) {
        const meta = await getRes.json();
        currentSha = meta.sha;
      }

      const contentEncoded = utf8ToBase64(JSON.stringify(state, null, 2));
      const bodyPayload = {
        message: `Sync business profile & bills (${new Date().toLocaleString('en-IN')})`,
        content: contentEncoded,
        branch,
      };
      if (currentSha) bodyPayload.sha = currentSha;

      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyPayload),
      });

      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        throw new Error(errData.message || `GitHub API Error (${putRes.status})`);
      }

      const putData = await putRes.json();
      saveSyncConfig({
        lastSha: putData.content && putData.content.sha ? putData.content.sha : '',
        lastSyncedAt: new Date().toISOString(),
      });

      isPushing = false;
      updateSyncUiIndicator('synced', 'All Devices Synced');
      if (!silent) QuickBillUtils.showToast('✓ Saved & Synced across all your devices!');
      return true;
    } catch (err) {
      isPushing = false;
      console.error('GitHub Sync Push Error:', err);
      updateSyncUiIndicator('', 'Sync Retry');
      if (!silent) QuickBillUtils.showToast(`Sync error: ${err.message}`, 'error');
      return false;
    }
  }

  /**
   * Real-time background check: pulls changes if another device (APK or Website) updated the Cloud DB
   */
  async function checkForRemoteUpdates() {
    if (!isCloudConfigured() || isPushing || syncTimer) return false;
    const { branch, token, apiUrl } = getGitHubApiDetails();
    try {
      const res = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      });
      if (!res.ok) return false;
      const fileObj = await res.json();
      if (fileObj.sha && fileObj.sha !== syncConfig.lastSha) {
        const remoteState = JSON.parse(base64ToUtf8(fileObj.content));
        if (remoteState && remoteState.settings) {
          const mergedBills = mergeCollectionsById(remoteState.bills, state.bills, 'id');
          const mergedProducts = mergeCollectionsById(remoteState.products, state.products, 'id');
          const mergedCustomers = mergeCollectionsById(remoteState.customers, state.customers, 'id');

          state = {
            ...structuredClone(defaultState),
            ...remoteState,
            settings: {
              ...structuredClone(defaultState.settings),
              ...(remoteState.settings || {}),
              stampConfig: {
                ...structuredClone(defaultState.settings.stampConfig),
                ...((remoteState.settings && remoteState.settings.stampConfig) || {}),
              },
            },
            bills: mergedBills,
            products: mergedProducts,
            customers: mergedCustomers,
          };
          saveLocalState(false);
          saveSyncConfig({
            lastSha: fileObj.sha,
            lastSyncedAt: new Date().toISOString(),
          });
          updateSyncUiIndicator('synced', 'All Devices Synced');
          return true;
        }
      }
    } catch {}
    return false;
  }

  async function pullFromGitHub(silent = false) {
    if (!isCloudConfigured()) return false;

    updateSyncUiIndicator('syncing', 'Loading Profile...');
    const { branch, token, apiUrl } = getGitHubApiDetails();

    try {
      const res = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      });

      if (res.status === 404) {
        return await pushToGitHub(silent);
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `GitHub API Error (${res.status})`);
      }

      const fileObj = await res.json();
      const jsonStr = base64ToUtf8(fileObj.content);
      const remoteState = JSON.parse(jsonStr);

      if (remoteState && remoteState.settings) {
        // Smart check: If this device (e.g. user's Computer) has customized business details
        // and the cloud still had default template, push Computer's details to Cloud!
        const localIsCustom = isCustomizedProfile(state);
        const remoteIsCustom = isCustomizedProfile(remoteState);

        if (localIsCustom && !remoteIsCustom) {
          await pushToGitHub(true);
          updateSyncUiIndicator('synced', 'All Devices Synced');
          return true;
        }

        const mergedBills = mergeCollectionsById(remoteState.bills, state.bills, 'id');
        const mergedProducts = mergeCollectionsById(remoteState.products, state.products, 'id');
        const mergedCustomers = mergeCollectionsById(remoteState.customers, state.customers, 'id');

        state = {
          ...structuredClone(defaultState),
          ...remoteState,
          settings: {
            ...structuredClone(defaultState.settings),
            ...(remoteState.settings || {}),
            stampConfig: {
              ...structuredClone(defaultState.settings.stampConfig),
              ...((remoteState.settings && remoteState.settings.stampConfig) || {}),
            },
          },
          bills: mergedBills,
          products: mergedProducts,
          customers: mergedCustomers,
        };
        saveLocalState(false);
        saveSyncConfig({
          lastSha: fileObj.sha || '',
          lastSyncedAt: new Date().toISOString(),
        });
        updateSyncUiIndicator('synced', 'All Devices Synced');
        if (!silent) QuickBillUtils.showToast('✓ Loaded latest Business Profile & Bills!');
        return true;
      }
      return false;
    } catch (err) {
      console.error('GitHub Sync Pull Error:', err);
      updateSyncUiIndicator('', 'Local Mode');
      if (!silent) QuickBillUtils.showToast(`Cloud load error: ${err.message}`, 'error');
      return false;
    }
  }

  /**
   * Authenticate Business Password & Automatically Sync Profile Across Computer, Tablet & Phone
   */
  async function authenticateAndSyncProfile(enteredPassword) {
    const cleanEntered = String(enteredPassword || '').trim();
    if (!cleanEntered) {
      return { ok: false, error: 'Please enter your Business Password (Demo: demo1234).' };
    }

    const localPin = String(state.settings.appPin || DEFAULT_DEMO_PIN).trim();

    // If user has NOT connected their own Private GitHub Repo, operate cleanly in Local-First Demo Mode
    if (!isCloudConfigured()) {
      if (cleanEntered === localPin) {
        updateSyncUiIndicator('', 'Local Mode (Click to Sync)');
        return { ok: true, mode: 'local_mode' };
      }
      return { ok: false, error: `Incorrect password. Hint: Demo password is "${DEFAULT_DEMO_PIN}" (or your custom saved password).` };
    }

    const { branch, token, apiUrl } = getGitHubApiDetails();

    try {
      const res = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      });

      if (res.status === 404) {
        if (cleanEntered !== localPin) {
          return { ok: false, error: 'Incorrect Business Password. Please try again.' };
        }
        await pushToGitHub(true);
        return { ok: true, mode: 'uploaded_initial_profile' };
      }

      if (res.ok) {
        const fileObj = await res.json();
        const remoteState = JSON.parse(base64ToUtf8(fileObj.content));
        const cloudPin = String((remoteState.settings && remoteState.settings.appPin) || DEFAULT_DEMO_PIN).trim();

        if (cleanEntered !== cloudPin && cleanEntered !== localPin) {
          return { ok: false, error: 'Incorrect Business Password. Please try again.' };
        }

        const localIsCustom = isCustomizedProfile(state);
        const remoteIsCustom = isCustomizedProfile(remoteState);

        if (localIsCustom && !remoteIsCustom) {
          await pushToGitHub(true);
          return { ok: true, mode: 'migrated_local_to_cloud' };
        }

        const mergedBills = mergeCollectionsById(remoteState.bills, state.bills, 'id');
        const mergedProducts = mergeCollectionsById(remoteState.products, state.products, 'id');
        const mergedCustomers = mergeCollectionsById(remoteState.customers, state.customers, 'id');

        let chosenSettings = remoteState.settings || state.settings;
        if (localIsCustom && remoteIsCustom) {
          const tLocal = new Date(state.updatedAt || 0).getTime();
          const tRemote = new Date(remoteState.updatedAt || 0).getTime();
          if (tLocal > tRemote) {
            chosenSettings = state.settings;
          }
        }

        state = {
          ...structuredClone(defaultState),
          ...remoteState,
          settings: {
            ...structuredClone(defaultState.settings),
            ...chosenSettings,
            stampConfig: {
              ...structuredClone(defaultState.settings.stampConfig),
              ...((chosenSettings && chosenSettings.stampConfig) || {}),
            },
          },
          bills: mergedBills,
          products: mergedProducts,
          customers: mergedCustomers,
        };

        saveLocalState(false);
        saveSyncConfig({
          lastSha: fileObj.sha || '',
          lastSyncedAt: new Date().toISOString(),
        });
        updateSyncUiIndicator('synced', 'All Devices Synced');

        if (localIsCustom) {
          pushToGitHub(true);
        }

        return { ok: true, mode: 'loaded_from_cloud' };
      }
    } catch (err) {
      console.warn('Offline fallback during login:', err);
    }

    if (cleanEntered === localPin) {
      return { ok: true, mode: 'offline_local' };
    }
    return { ok: false, error: 'Incorrect Business Password.' };
  }

  /* ========================================================================
     JSON Backup & CSV Export
     ======================================================================== */
  function exportBackupJson() {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeShop = (state.settings.shopName || 'shop').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `${safeShop}-billing-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importBackupJson(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
      throw new Error('Invalid backup file format');
    }
    state = {
      ...structuredClone(defaultState),
      ...parsed,
      settings: {
        ...structuredClone(defaultState.settings),
        ...(parsed.settings || {}),
      },
      products: Array.isArray(parsed.products) ? parsed.products : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      bills: Array.isArray(parsed.bills) ? parsed.bills : [],
    };
    saveLocalState(true);
    return state;
  }

  function exportBillsToCsv() {
    if (!state.bills.length) {
      QuickBillUtils.showToast('No saved bills to export yet.', 'error');
      return;
    }
    const headers = [
      'Bill No',
      'Date',
      'Doc Type',
      'Customer Name',
      'Customer Mobile',
      'Customer Address',
      'Items Summary',
      'Subtotal',
      'Discount',
      'Extra Charge',
      'Grand Total',
      'Amount Received',
      'Balance Due',
      'Payment Mode',
      'Payment Status',
    ];

    const escapeCsv = (val) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const rows = state.bills.map((b) => {
      const itemsSummary = (b.items || [])
        .map((i) => `${i.name} (${i.qty} ${i.unit || ''} x ₹${i.price})`)
        .join('; ');
      return [
        b.billNumber,
        b.date,
        b.docTitle,
        b.customerName || 'Walk-in Customer',
        b.customerPhone || '',
        b.customerAddress || '',
        itemsSummary,
        b.subtotal,
        b.billDiscountAmount || 0,
        b.extraChargeAmount || 0,
        b.grandTotal,
        b.amountReceived,
        b.balanceDue,
        b.paymentMode,
        b.status,
      ].map(escapeCsv).join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bills-Report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return {
    getState,
    getSettings,
    updateSettings,
    peekNextBillNumber,
    upsertProductRate,
    deleteProductRate,
    upsertCustomer,
    saveBill,
    deleteBill,
    getSyncConfig: () => syncConfig,
    saveSyncConfig,
    isCloudConfigured,
    pushToGitHub,
    pullFromGitHub,
    checkForRemoteUpdates,
    authenticateAndSyncProfile,
    exportBackupJson,
    importBackupJson,
    exportBillsToCsv,
  };
})();
