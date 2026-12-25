import { Link } from 'react-router-dom';
import { Dna, FileBarChart, FlaskConical, GitCompareArrows, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { paths } from '../../routes/paths';

const features = [
  {
    icon: FlaskConical,
    title: 'Sequence analysis',
    body: 'Upload FASTA, FASTQ, VCF, or paste raw sequence. Get GC content, quality flags, motif regions, and anomaly signals in seconds.',
  },
  {
    icon: FileBarChart,
    title: 'Reproducible reports',
    body: 'Every analysis produces a self-contained HTML report and structured JSON you can download, share, and re-run.',
  },
  {
    icon: GitCompareArrows,
    title: 'Sequence comparison',
    body: 'Compare any two stored analyses and inspect substitutions, insertions, and deletions with transparent positions.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by design',
    body: 'Your sequences belong to your account. Analyses are visible only to you, and access tokens never touch browser storage.',
  },
  {
    icon: Sparkles,
    title: 'Research AI assistant',
    body: 'The optional metrics demo and the account assistant are separate. Check assistant status in your workspace.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-slate-950 bg-mesh-dark text-slate-100">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4 sm:px-6 sm:py-6">
        <div className="flex items-center gap-2">
          <Dna className="h-7 w-7 text-brand-400" />
          <span className="text-xl font-bold text-gradient">Genopedia</span>
        </div>
        <div className="flex w-full flex-wrap items-center justify-between gap-3 whitespace-nowrap sm:w-auto">
          {user ? (
            <Link to={paths.dashboard} className={buttonClasses("primary", "md", "min-h-11")}>Open workspace</Link>
          ) : (
            <>
              <Link to={paths.login} className="inline-flex min-h-11 items-center text-sm text-slate-300 hover:text-white">
                Sign in
              </Link>
              <Link to={paths.register} className={buttonClasses("primary", "md", "min-h-11")}>Create account</Link>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-8 text-center sm:pt-16">
        <p className="mx-auto mb-4 inline-block rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1 text-xs font-medium text-brand-300">
          Research use only — not for clinical or diagnostic use
        </p>
        <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
          Your <span className="text-gradient">sequence analysis</span> workspace
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-400">
          Inspect records locally or save analyses in your account. Research Studio notes stay in this browser until you export them.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link to={user ? paths.dashboard : paths.register} className={buttonClasses('primary', 'lg')}>Start analyzing</Link>
          <Link to={paths.login} className={buttonClasses('outline', 'lg')}>Sign in</Link>
        </div>
        <p className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-slate-500">
          <Link to="/quick" className="font-medium text-brand-300 hover:text-brand-200">Open the optional AI API demo →</Link>
          <Link to="/references" className="font-medium text-brand-300 hover:text-brand-200">Explore protein references →</Link>
          <Link to="/sequence" className="font-medium text-brand-300 hover:text-brand-200">Paste a sequence, get BLAST matches →</Link>
        </p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-20 md:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, body }) => (
          <Card key={title} variant="glass" className="animate-fade-up">
            <Icon className="mb-3 h-6 w-6 text-brand-400" />
            <h3 className="mb-2 font-semibold">{title}</h3>
            <p className="text-sm leading-relaxed text-slate-400">{body}</p>
          </Card>
        ))}
      </section>

      <footer className="border-t border-slate-800 px-6 py-8 text-center text-xs text-slate-500">
        Genopedia is a research tool. It does not provide medical advice, diagnosis, or treatment, and it never performs
        automatic sequence edits.
      </footer>
    </div>
  );
}
