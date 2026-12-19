import Link from 'next/link';

export default function NotFound() {
  return <div className="fail"><p>Bunday sahifa yo‘q.</p><Link className="btn on-field" data-b="vohas" href="/">Bosh sahifa</Link></div>;
}
