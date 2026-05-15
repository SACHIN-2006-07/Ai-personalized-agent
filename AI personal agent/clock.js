// clock.js — Live clock, date display, and contextual greeting

const Clock = (() => {
  const clockEl   = document.getElementById('clockDisplay');
  const dateEl    = document.getElementById('dateDisplay');
  const timeEl    = document.getElementById('greetingTime');
  const nameEl    = document.getElementById('greetingName');

  const DAYS   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const pad = n => String(n).padStart(2, '0');

  const getGreetingPeriod = (h) => {
    if (h < 5)  return { label: 'Late Night', emoji: '🌙' };
    if (h < 12) return { label: 'Good Morning', emoji: '☀️' };
    if (h < 17) return { label: 'Good Afternoon', emoji: '🌤' };
    if (h < 21) return { label: 'Good Evening', emoji: '🌆' };
    return { label: 'Good Night', emoji: '🌙' };
  };

  const tick = () => {
    const now = new Date();
    const h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;

    if (clockEl) clockEl.textContent = `${pad(h12)}:${pad(m)}:${pad(s)} ${ampm}`;
    if (dateEl)  dateEl.textContent  = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;

    const { label, emoji } = getGreetingPeriod(h);
    if (timeEl) timeEl.textContent = emoji;

    const settings = Storage.get('settings', {});
    const userName = settings.userName || '';
    const greeting = settings.userGreeting || 'Hello';
    if (nameEl) nameEl.textContent = userName ? `${greeting}, ${userName}` : `${greeting}!`;
  };

  const init = () => {
    tick();
    setInterval(tick, 1000);
  };

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => Clock.init());