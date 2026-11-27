/* Mobil Garaj - kalici giris yonlendirmesi. Sifreyi saklamaz. */
(function (window) {
    "use strict";
    const KEY = "mobilGaraj_user";
    const TOKEN_KEY = "mobilGaraj_authToken";
    const SERVER_KEY = "mobilGaraj_loginServer";
    const URL_KEY = "mobilGaraj_serverUrl";

    function read() {
        try {
            if (!window.localStorage.getItem(TOKEN_KEY)) return null;
            const raw = window.localStorage.getItem(KEY);
            if (!raw) return null;
            const user = JSON.parse(raw);
            if (!user || typeof user !== "object" ||
                !Number.isSafeInteger(Number(user.id)) || Number(user.id) <= 0 ||
                typeof user.email !== "string" || !user.email.includes("@") ||
                typeof user.fullName !== "string" || !user.fullName.trim()) return null;
            // Farkli sunucuya baglaninca onceki sunucunun hesabini acma.
            const boundServer = window.localStorage.getItem(SERVER_KEY);
            const currentServer = window.localStorage.getItem(URL_KEY);
            if (boundServer && currentServer && boundServer !== currentServer) return null;
            return user;
        } catch (_) {
            return null;
        }
    }

    function save(user) {
        if (typeof user?.token === "string" && /^[0-9a-f]{64}$/i.test(user.token))
            window.localStorage.setItem(TOKEN_KEY, user.token);
        const { token: _secret, ...profile } = user;
        window.localStorage.setItem(KEY, JSON.stringify(profile));
        const currentServer = window.localStorage.getItem(URL_KEY);
        if (currentServer) window.localStorage.setItem(SERVER_KEY, currentServer);
        else window.localStorage.removeItem(SERVER_KEY);
    }

    function clear() {
        window.localStorage.removeItem(KEY);
        window.localStorage.removeItem(TOKEN_KEY);
        window.localStorage.removeItem(SERVER_KEY);
    }

    window.MobilGarajSession = { read, save, clear, token: () => window.localStorage.getItem(TOKEN_KEY), hasSession: () => read() !== null };
})(window);
