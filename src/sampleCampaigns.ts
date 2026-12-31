import type { Campaign } from './contexts/CampaignContext';

const examples = [
  {
    id: 'reading-room', title: 'Community reading room', category: 'Education',
    creatorName: 'Page Turners', goalAmount: 25000, currentAmount: 14500, backersCount: 24,
    shortDescription: 'Help a neighbourhood library add books and desks for after-school reading.',
    fullDescription: 'The library plans to open a quiet corner for children who share study space at home. The sample budget sets aside ₹15,000 for bilingual books and ₹10,000 for four desks and reading lamps.'
  },
  {
    id: 'urban-grove', title: 'A grove for our school', category: 'Environment',
    creatorName: 'Green Courtyard', goalAmount: 40000, currentAmount: 30000, backersCount: 51,
    shortDescription: 'Plant native trees along the path from the school gate to the playground.',
    fullDescription: 'Students would map the hottest parts of the path and choose native species with a nursery. The example budget covers 40 saplings, protective guards and watering through the first summer.'
  },
  {
    id: 'night-sky', title: 'Stars on the move', category: 'Technology',
    creatorName: 'Open Sky Club', goalAmount: 60000, currentAmount: 21000, backersCount: 16,
    shortDescription: 'Bring a travelling telescope and free stargazing nights to village schools.',
    fullDescription: 'A volunteer astronomy club would visit six schools over one term. This example includes a portable telescope, a sturdy tripod, star charts and transport for each evening session.'
  }
];

// Public examples only. Keep them outside the API, account data and reporting.
export const samples: Campaign[] = examples.map(row => ({
  ...row, sample:true, creatorId:'sample', status:'active', images:['/examples/'+row.id+'.svg'],
  rewards:[], tags:[], createdAt:'2026-01-01', endDate:''
}));
