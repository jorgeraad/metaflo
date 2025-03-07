import Link from 'next/link';
import Button from './Button';
import styles from './navigation.module.css';

function NavLink({ 
  href, 
  children 
}: { 
  href: string; 
  children: React.ReactNode 
}) {
  return (
    <Link href={href} className={styles['nav-link']}>
      {children}
    </Link>
  );
}

export default function Navigation() {
  return (
    <nav className={styles['main-nav']}>
      <div className={styles['nav-brand']}>
        <Link href="/" className={styles['brand-link']}>
          <span className="gradient-text">Metaflo</span>
        </Link>
      </div>
      <div className={styles['nav-links']}>
        <NavLink href="/workflows">Workflows</NavLink>
        <NavLink href="/workflows/create">Create Workflow</NavLink>
      </div>
      <div className={styles['nav-actions']}>
        <Button variant="ghost" size="small">
          Documentation
        </Button>
      </div>
    </nav>
  );
} 