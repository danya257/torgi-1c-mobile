'use strict';

const search = document.querySelector('#search');
const kind = document.querySelector('#kind');
const source = document.querySelector('#source');
const count = document.querySelector('#count');
const tenders = document.querySelector('#tenders');
const sources = document.querySelector('#sources');
const freshness = document.querySelector('#freshness');
const telegram = window.Telegram?.WebApp;
if (telegram?.initData) {
  telegram.ready();
  telegram.expand();
}
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Moscow'
});
let data;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  return node;
}

function card(item) {
  const row = element('li');
  row.className = 'tender';
  const details = element('div');
  const heading = element('h2');
  const link = element('a', item.title);
  link.href = item.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  if (telegram?.initData) {
    link.addEventListener('click', event => {
      event.preventDefault();
      telegram.openLink(item.url);
    });
  }
  heading.append(link);
  details.append(element('p', [item.source, item.section, '№ ' + item.number, item.kind].filter(Boolean).join(' · ')),
                 heading, element('p', item.customer));
  const deadline = element('div');
  deadline.className = 'deadline';
  const time = element('time', dateFormat.format(new Date(item.deadline)));
  time.dateTime = item.deadline;
  deadline.append(element('p', 'Подать до'), time);
  if (item.price) deadline.append(element('p', item.price));
  row.append(details, deadline);
  return row;
}

function normalize(value) {
  return value.toLowerCase().replace(/1c/g, '1с').replaceAll('ё', 'е');
}

function render() {
  if (!data) return;
  const terms = normalize(search.value).trim().split(/\s+/);
  const items = data.items.filter(item => {
    const haystack = normalize([item.title, item.customer, item.kind, item.number].join(' '));
    return new Date(item.deadline).getTime() > Date.now() &&
           (!kind.value || item.kind === kind.value) &&
           (!source.value || item.source === source.value) &&
           terms.every(term => haystack.includes(term));
  });
  const pending = data.sources.every(stat => !stat.updated && !stat.failed);
  count.textContent = items.length ? 'Найдено: ' + items.length :
    pending ? 'Идёт первое обновление. Список появится автоматически.' :
    'Открытых закупок по этим фильтрам нет';
  tenders.replaceChildren(...items.map(card));
}

async function load() {
  try {
    const response = await fetch("https://raw.githubusercontent.com/danya257/torgi-1c-mobile/feed/tenders.json", {cache: 'no-store'});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    data = await response.json();
    const synced = new Date(data.published_at);
    const stale = Date.now() - synced.getTime() > 40 * 60_000;
    freshness.textContent = (stale ? 'Синхронизация задерживается. Последняя загрузка ' : 'Последняя загрузка ') + dateFormat.format(synced) + ' мск';
    freshness.classList.toggle('problem', stale);
    if (source.options.length === 1) {
      for (const stat of data.sources) source.add(new Option(stat.name, stat.name));
    }
    sources.replaceChildren(...data.sources.map(stat => {
      const updated = stat.updated ? dateFormat.format(new Date(stat.updated)) : '';
      const staleSource = stat.updated && Date.now() - Date.parse(stat.updated) > 75 * 60_000;
      const state = staleSource ? 'данные устарели, последнее обновление ' + updated : stat.failed
        ? (updated ? 'частичное обновление, последняя полная загрузка ' + updated : 'часть запросов недоступна')
        : (updated ? 'обновлено ' + updated : 'ожидает загрузки');
      const status = element('li', stat.name + ' · ' + state);
      if (stat.failed || staleSource) status.className = 'problem';
      return status;
    }));
    render();
  } catch {
    if (data) {
      freshness.textContent = 'Свежие данные пока недоступны. Показан последний полученный список.';
      freshness.classList.add('problem');
      render();
    } else {
      count.textContent = 'Список пока недоступен. Страница повторит запрос автоматически.';
    }
  }
}

search.addEventListener('input', render);
kind.addEventListener('change', render);
source.addEventListener('change', render);
load();
setInterval(load, 60_000);
