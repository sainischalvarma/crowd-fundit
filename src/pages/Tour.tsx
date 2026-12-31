import { Link, useSearchParams } from 'react-router-dom';

const views = [
  ['wizard','New campaign','Set a funding goal, tell your story and prepare a submission.'],
  ['verification','Verification','Choose documents for a private review and track the decision.'],
  ['creator','Creator','Manage campaigns and switch between fundraising and personal giving.'],
  ['donor','Donor','Track contributions and revisit saved campaigns.'],
  ['admin','Admin','Review submissions and monitor contributions.']
];

export default function Tour() {
  const [params] = useSearchParams();
  const [id,,description] = views.find(([key])=>key===params.get('view')) || views[0];
  return <section className="wrap browse">
    <div className="section-title"><h1>Product tour</h1><Link to="/explore">Explore campaigns →</Link></div>
    <p>Explore the workflows without signing in. These screenshots use fictional accounts and figures. Select a screenshot to open it full size.</p>
    <nav className="flex gap-2 flex-wrap my-6" aria-label="Tour screens">
      {views.map(([key,title])=><Link key={key} aria-current={id===key?'page':undefined} className={id===key?'btn-hero compact':'btn-outline-hero'} to={'/product-tour?view='+key}>{title}</Link>)}
    </nav>
    <p className="mb-4 font-semibold">{description}</p>
    <a href={'/tour/'+id+'.png'} aria-label="Open full-size screenshot"><img className="rounded-2xl border w-full" src={'/tour/'+id+'.png'} alt={description}/></a>
  </section>;
}
