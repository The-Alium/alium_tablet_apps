// Notes: one text, kept with tablet storage ( data/alium_tablet/apps/notes/text.txt ).
const text = document.getElementById('text');
const state = document.getElementById('state');
let timer = null, loaded = false;

tablet.on('open', async () => {
    if (loaded) return;
    loaded = true;
    text.value = (await tablet.call('storage.read', 'text')) || '';
    state.textContent = tablet.t('saved');
});

text.addEventListener('input', () => {
    state.textContent = '…';
    clearTimeout(timer);
    timer = setTimeout(async () => {
        await tablet.call('storage.write', 'text', text.value);
        state.textContent = tablet.t('saved');
    }, 600);
});
