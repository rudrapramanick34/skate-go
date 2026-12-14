/**
 * Skate Go - Admin Auth Guard
 * Centralized Supabase Auth helper for checking active sessions, route protection, login & logout execution.
 */

/**
 * Orders and search logs are written by anonymous visitors, so their text is never trusted.
 * Swaps the characters that can start HTML or break out of an attribute for look-alikes,
 * and stops a value from running as a spreadsheet formula in the CSV exports.
 */
window.skSafe = function skSafe(value) {
  if (typeof value === 'string') {
    const text = value.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”').replace(/'/g, '’').replace(/`/g, '‘');
    return /^[=@\t\r]|^[+-](?![\d\s]+$)/.test(text) ? `'${text}` : text;
  }
  if (Array.isArray(value)) return value.map(window.skSafe);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [window.skSafe(k), window.skSafe(v)]));
  return value;
};

class AdminAuthGuard {
  constructor() {
    this.initPromise = this.init();
  }

  /**
   * Resolves the Supabase client safely
   */
  async getClient() {
    if (window.dbService) {
      return await window.dbService.getClient();
    }
    if (window.supabaseClient) {
      return window.supabaseClient;
    }
    return new Promise((resolve) => {
      const interval = setInterval(() => {
        if (window.supabaseClient) {
          clearInterval(interval);
          resolve(window.supabaseClient);
        } else if (window.dbService && window.dbService.client) {
          clearInterval(interval);
          resolve(window.dbService.client);
        }
      }, 50);
    });
  }

  /**
   * Auto-run on initialization to inspect route and enforce access rules
   */
  async init() {
    const client = await this.getClient();

    // Attach real-time session state listener
    if (client && client.auth) {
      client.auth.onAuthStateChange((event) => {
        const path = window.location.pathname;
        const isLoginPage = path.endsWith('index.html') || path.endsWith('/admin/') || path.endsWith('/admin');

        if (event === 'SIGNED_OUT' && !isLoginPage) {
          window.location.href = 'index.html';
        }
      });
    }

    const path = window.location.pathname;
    const isLoginPage = path.endsWith('index.html') || path.endsWith('/admin/') || path.endsWith('/admin');

    if (isLoginPage) {
      await this.redirectIfAuthenticated();
    } else {
      await this.enforceAuth();
    }
  }

  /**
   * Get Current Supabase Auth Session
   */
  async getSession() {
    try {
      const client = await this.getClient();
      if (!client) return null;
      const { data, error } = await client.auth.getSession();
      if (error || !data.session) return null;
      return data.session;
    } catch (e) {
      console.error('[AdminAuthGuard] Session evaluation exception:', e);
      return null;
    }
  }

  /**
   * Enforces protection on private admin routes: dashboard, products, orders, categories
   */
  async enforceAuth() {
    const session = await this.getSession();
    if (!session) {
      window.location.href = 'index.html';
    }
    return session;
  }

  /**
   * Redirects authenticated admin away from login page to dashboard
   */
  async redirectIfAuthenticated() {
    const session = await this.getSession();
    if (session) {
      window.location.href = 'dashboard.html';
    }
  }

  /**
   * Executes Email + Password Login via Supabase Auth
   */
  async login(email, password) {
    try {
      const client = await this.getClient();
      if (!client) {
        return { success: false, error: 'Supabase authentication service unavailable.' };
      }

      const wait = this.lockedFor();
      if (wait) {
        return { success: false, error: `Too many wrong attempts. Try again in ${wait} min.` };
      }

      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.status === 429) return { success: false, error: 'Too many attempts. Wait a few minutes and try again.' };
        this.countFailure();
        return { success: false, error: error.message };
      }

      // is_admin() comes from supabase-security.sql. Until that has run, the call fails and is ignored.
      const { data: allowed } = await client.rpc('is_admin');
      if (allowed === false) {
        await client.auth.signOut();
        this.countFailure();
        return { success: false, error: 'This account is not an admin.' };
      }
      localStorage.removeItem('sg_login_tries');
      return { success: true, user: data.user, session: data.session };
    } catch (err) {
      return { success: false, error: 'Unexpected login network failure.' };
    }
  }

  /* 5 wrong passwords lock this browser for 15 minutes, doubling each time after that.
     This slows down guessing from the login page. Supabase's own rate limits cover direct API calls. */
  tries() {
    try { return JSON.parse(localStorage.getItem('sg_login_tries')) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; }
  }

  lockedFor() {
    return Math.max(0, Math.ceil((this.tries().until - Date.now()) / 60000));
  }

  countFailure() {
    const t = this.tries();
    t.n += 1;
    if (t.n % 5 === 0) t.until = Date.now() + Math.min(24 * 60, 15 * 2 ** (t.n / 5 - 1)) * 60000;
    localStorage.setItem('sg_login_tries', JSON.stringify(t));
  }

  /**
   * Clears Supabase session and redirects to login
   */
  async logout() {
    try {
      const client = await this.getClient();
      if (client && client.auth) {
        await client.auth.signOut();
      }
    } catch (err) {
      console.error('[AdminAuthGuard] Logout exception:', err);
    } finally {
      window.location.href = 'index.html';
    }
  }
}

// Global Singleton Instance
window.adminAuthGuard = new AdminAuthGuard();