import type { Campaign } from '../gameplay/Campaign';
import type { CampaignAction } from '../gameplay/WorldQuests';
import { jobReady, VILLAGE_JOBS } from '../gameplay/VillageJobs';
import { setLearningText } from './LearningText';

export function renderVillageJobBoard(parent: HTMLElement, campaign: Campaign, action: (value: CampaignAction) => void): void {
  const section = document.createElement('section'); section.className = 'village-job-board';
  const title = document.createElement('h2'); title.textContent = `Auenquell · Eigene Figur programmieren · ${campaign.snapshot.village.completed.length}/4`;
  section.append(title);
  for (const [index, job] of VILLAGE_JOBS.entries()) {
    const card = document.createElement('article'); card.className = 'glossary-card'; card.dataset.villageJob = job.id;
    const heading = document.createElement('h3'); heading.textContent = `${index + 1}. ${job.title}`;
    const intro = document.createElement('p'); setLearningText(intro, job.objective);
    const status = document.createElement('p'); const done = campaign.snapshot.village.completed.includes(job.id);
    const ready = jobReady(job.id, campaign.snapshot.village);
    status.textContent = `${job.giver} · ${done ? '✓ Abgeschlossen' : ready ? 'Bereit' : `Vorher: ${VILLAGE_JOBS[index - 1].title}`}`;
    const button = document.createElement('button'); button.type = 'button'; button.disabled = !ready || campaign.region !== 'village' || Boolean(campaign.interior);
    button.textContent = campaign.region !== 'village' ? 'Reise zuerst nach Auenquell' : campaign.interior ? 'Verlasse zuerst das Haus' : done ? 'Erneut üben' : 'Eigene Figur programmieren';
    button.addEventListener('click', () => action(`village-job:${job.id}`)); card.append(heading, status, intro, button); section.append(card);
  }
  parent.append(section);
}
