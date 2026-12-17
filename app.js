const screens = [...document.querySelectorAll('.screen')];
const $ = id => document.getElementById(id);
const STORAGE_KEY = 'islandTreasuresQuestV4';

const CODE_HASHES = {
  temple: '9de05beff439add983f26430b8ae6846a0247071c0e640e401c297d22d6ff0d1',
  diamond: '6d924f7bddebb3a59fdc05c0e6eab5623c535e3538946a8301ca0fdd7bf61f76',
  booty: '613b11c983201f40b8637cd79c401ab0d2529ba7581ba33bd102653b097c5076'
};

const missions = [
  {
    title: 'Island Treasures',
    copy: 'Ask the cashier for your first code. A free charm and bracelet are waiting at the next stop, Diamonds.',
    codeLabel: 'Enter your first code',
    hash: CODE_HASHES.temple
  },
  {
    title: 'Diamonds International',
    copy: 'Cross to the entrance by the yellow Breitling panel. Ask the team for your second code and your free gift.',
    codeLabel: 'Enter your second code',
    hash: CODE_HASHES.diamond
  },
  {
    title: 'Island Booty',
    copy: 'Take the elevator down from Diamonds. Ask for the final code at the Island Booty checkout.',
    codeLabel: 'Enter your final code',
    hash: CODE_HASHES.booty
  }
];

const blankState = () => ({ screen: 'welcome', questStep: 0, rewardCode: null, claimed: false });
let state = loadState();

function loadState() {
  try { return { ...blankState(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }; }
  catch { return blankState(); }
}

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

function show(id, persist = true) {
  screens.forEach(screen => screen.classList.toggle('active', screen.id === id));
  $('resetButton').hidden = id === 'welcome';
  if (persist) { state.screen = id; saveState(); }
  window.scrollTo(0, 0);
}

async function digest(value) {
  const data = new TextEncoder().encode(value.trim().toUpperCase());
  const result = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(result)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function makeRewardCode() {
  if (state.rewardCode) return state.rewardCode;
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  state.rewardCode = `IT-${String(1000 + (values[0] % 9000))}`;
  saveState();
  return state.rewardCode;
}

function renderMission() {
  if (state.questStep >= missions.length) return renderReward();
  const mission = missions[state.questStep];
  $('questStepLabel').textContent = `Stop ${state.questStep + 1} of ${missions.length}`;
  $('questProgress').style.width = `${((state.questStep + 1) / missions.length) * 100}%`;
  $('missionTitle').textContent = mission.title;
  $('missionCopy').textContent = mission.copy;
  $('missionCodeLabel').textContent = mission.codeLabel;
  $('diamondsPhotos').hidden = state.questStep !== 1;
  $('diamondsGift').hidden = state.questStep !== 1;
  $('elevatorPhotos').hidden = state.questStep !== 2;
  $('arrivalPhotos').hidden = state.questStep !== 2;
  $('missionCode').value = '';
  $('missionCode').removeAttribute('aria-invalid');
  $('missionMessage').textContent = '';
  show('quest');
}

function renderReward() {
  $('rewardCode').textContent = makeRewardCode();
  $('voucherStatus').textContent = state.claimed ? 'Souvenir claimed' : 'Ready to claim';
  $('rewardInstruction').textContent = state.claimed
    ? 'This device recorded the souvenir as claimed.'
    : 'Show this screen at the Island Booty checkout for your surprise souvenir.';
  $('claimButton').disabled = state.claimed;
  $('claimButton').textContent = state.claimed ? 'Souvenir already claimed' : 'Staff: mark souvenir as claimed';
  document.querySelector('.voucher').classList.toggle('claimed', state.claimed);
  show('reward');
}

$('terms').addEventListener('change', () => {
  if ($('terms').checked) $('welcomeMessage').textContent = '';
});

$('acceptQuest').addEventListener('click', () => {
  if (!$('terms').checked) {
    $('welcomeMessage').textContent = 'Please accept the promotion terms to start.';
    $('terms').focus();
    return;
  }
  state.questStep = 0;
  state.rewardCode = null;
  state.claimed = false;
  saveState();
  renderMission();
  $('missionTitle').focus({ preventScroll: true });
});

$('missionCode').addEventListener('input', () => {
  $('missionCode').removeAttribute('aria-invalid');
  $('missionMessage').textContent = '';
});

$('missionForm').addEventListener('submit', async event => {
  event.preventDefault();
  const input = $('missionCode');
  const button = $('checkCode');
  const mission = missions[state.questStep];
  if (!mission || button.disabled) return;

  button.disabled = true;
  try {
    if (await digest(input.value) !== mission.hash) {
      input.setAttribute('aria-invalid', 'true');
      $('missionMessage').textContent = 'That code didn’t match. Check with the team and try again.';
      return;
    }
    state.questStep += 1;
    renderMission();
    const heading = state.screen === 'reward' ? $('rewardHeading') : $('missionTitle');
    heading.focus({ preventScroll: true });
  } catch {
    $('missionMessage').textContent = 'The code couldn’t be checked. Try reopening the quest in your browser.';
  } finally {
    button.disabled = false;
  }
});

$('claimButton').addEventListener('click', () => {
  if (state.claimed) return;
  if (!confirm('Staff confirmation: mark this souvenir as claimed? This cannot be undone on this device.')) return;
  state.claimed = true;
  saveState();
  renderReward();
});

function reset() {
  if (state.screen !== 'welcome' && !confirm('Restart the Treasure Quest and clear the current progress on this device?')) return;
  state = blankState();
  saveState();
  $('terms').checked = false;
  $('welcomeMessage').textContent = '';
  show('welcome');
}

$('resetButton').addEventListener('click', reset);
$('finishButton').addEventListener('click', () => show('welcome'));

function wireDialog(openButton, dialog) {
  openButton.addEventListener('click', () => dialog.showModal());
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
}

wireDialog($('openTerms'), $('termsDialog'));
wireDialog($('openPrivacy'), $('privacyDialog'));

const routePhotoDialog = $('routePhotoDialog');
const routePhotoEnlarged = $('routePhotoEnlarged');

document.querySelectorAll('.route-photo-button').forEach(button => {
  button.addEventListener('click', () => {
    const photo = button.querySelector('img');
    routePhotoEnlarged.src = photo.src;
    routePhotoEnlarged.alt = photo.alt;
    $('routePhotoCaption').textContent = button.closest('figure').querySelector('figcaption').textContent;
    routePhotoDialog.showModal();
  });
});

routePhotoDialog.querySelector('[data-close]').addEventListener('click', () => routePhotoDialog.close());
routePhotoDialog.addEventListener('click', event => {
  if (event.target === routePhotoDialog) routePhotoDialog.close();
});

const resumable = ['welcome', 'quest', 'reward'].includes(state.screen) ? state.screen : 'welcome';
if (resumable === 'quest') renderMission();
else if (resumable === 'reward') renderReward();
else show('welcome', false);
