import { heroName, t, tr } from '../core/i18n';
import { raceOf } from '../data/races';
import { MAX_BACKUP_BYTES, parseBackup, stringifyBackup } from '../game/saveTransfer';
import type { Save } from '../game/types';

export function downloadBackup(s: Save) {
  const blob = new Blob([stringifyBackup(s)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'Souls-in-Abyss-' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}

/** Keep file handles and the pending save outside the game's periodically redrawn panels. */
export function chooseBackup(replacing: boolean, restore: (save: Save) => boolean) {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.onchange = async () => {
    const file = picker.files?.[0];
    if (!file) return;
    let save: Save | null = null;
    try {
      if (file.size <= MAX_BACKUP_BYTES) save = parseBackup(await file.text());
    } catch { /* An unreadable file leaves the current journey untouched. */ }
    const box = document.createElement('dialog');
    box.className = 'backup-dialog box';
    box.setAttribute('aria-labelledby', 'backup-title');
    box.innerHTML = `<h3 id="backup-title">${t('importSave')}</h3>
      <p class="backup-summary"></p><p class="dim" role="status"></p>
      <div class="row"><button class="ghost" autofocus>${t('back')}</button>
      <button class="danger wide" id="backup-confirm">${t('loadSave')}</button></div>`;
    const confirm = box.querySelector<HTMLButtonElement>('#backup-confirm')!;
    const status = box.querySelector<HTMLElement>('[role="status"]')!;
    if (!save) {
      confirm.remove();
      status.textContent = tr({zh:'無法讀取這份備份。請選擇本版遊戲匯出的 JSON 檔。',en:'Unable to read this backup. Choose a JSON file exported by this version.'});
    } else {
      const candidate = save;
      box.querySelector('.backup-summary')!.textContent = [heroName(save.name),tr(raceOf(save.race).name),
        'Lv ' + save.lvl, tr({zh:`第 ${save.counters.rebirths + 1} 世`, en:`Life ${save.counters.rebirths + 1}`})].join(' · ');
      status.textContent = replacing
        ? tr({zh:'讀取後會取代目前進度。需要保留這一世，請先返回匯出。',en:'Loading replaces current progress. Go back and export it first if you want to keep it.'})
        : tr({zh:'要從這份備份繼續旅程嗎？',en:'Continue from this backup?'});
      confirm.onclick = () => {
        if (restore(candidate)) box.close();
        else {
          confirm.remove();
          status.textContent = tr({zh:'瀏覽器無法寫入存檔，已保留目前進度。',en:'Storage unavailable. Your current game is unchanged.'});
        }
      };
    }
    box.querySelector<HTMLButtonElement>('.ghost')!.onclick = () => box.close();
    box.onclose = () => box.remove();
    document.body.appendChild(box);
    box.showModal();
  };
  picker.click();
}
