// The count lives on the server ( sv.lua ); clicks go there through tablet net.
const count = document.getElementById('count');
const last = document.getElementById('last');

tablet.on('net:count', d => {
    count.textContent = d.count;
    last.textContent = d.last ? tablet.t('last', d.last) : '';
});
tablet.on('open', () => tablet.call('net.send', 'get', {}));
document.getElementById('add').addEventListener('click', () => tablet.call('net.send', 'click', {}));
