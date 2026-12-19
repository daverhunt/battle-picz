// Only loaded by the bundled TestFlight client.
window.BATTLE_PICZ_SUPABASE.authProviders = {};
const style = document.createElement('style');
style.textContent = `
.welcome-auth-buttons [data-provider], .settings-link-buttons, .settings-google-signin,
.settings-google-signin ~ .settings-link-status, .settings-row:has(.settings-notifications),
.settings-test-push, .settings-logout:not(.settings-delete-account) {display:none!important}
.welcome-auth-buttons {display:flex!important; justify-content:center}
.welcome-auth-buttons .welcome-guest {width:100%}
`;
document.head.append(style);
