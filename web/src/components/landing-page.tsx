import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, LockKeyhole, UserRound } from "lucide-react";

export default function LandingPage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link className="brand" href="/" aria-label="iLearn home">
          <span className="brand-mark"><GraduationCap size={22} strokeWidth={2.4} /></span>
          <span>iLearn<span className="brand-dot">.</span></span>
        </Link>
        <nav aria-label="Main navigation">
          <a href="#students">Students</a>
          <a href="#teachers">Teachers</a>
          <Link className="secondary-button" href="/login">Log in</Link>
          <Link className="primary-button" href="/signup?role=student">Sign up</Link>
        </nav>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">LEARN WITH CONFIDENCE</span>
          <h1>Learn, revise<br />and excel in<br />your own way.</h1>
          <p>Find clear lessons, live classes, and revision support from teachers who know their subjects.</p>
          <div className="landing-actions">
            <Link className="primary-button" href="/signup?role=student">Join as a student <ArrowRight size={16} /></Link>
            <Link className="secondary-button" href="/login?role=student">Student log in</Link>
          </div>
          <div className="landing-trust"><LockKeyhole size={14} /> Secure accounts · Simulated checkout for the professor demo</div>
        </div>
        <div className="landing-illustration" aria-hidden="true">
          <div className="landing-glow" />
          <span className="landing-spark spark-left">✦</span>
          <span className="landing-spark spark-right">✧</span>
          <div className="landing-orbit"><span>iL</span></div>
          <div className="landing-books"><i /><i /><i /></div>
          <div className="landing-note"><BookOpen size={17} /><span>Small steps.<br /><strong>Big progress.</strong></span></div>
        </div>
      </section>

      <section className="landing-paths" aria-label="Choose your account type">
        <article id="students" className="landing-path student-path">
          <span className="landing-path-icon"><UserRound size={19} /></span>
          <div><h2>Here to learn?</h2><p>Explore courses, build your progress, and keep your study plan in one place.</p></div>
          <Link className="text-link" href="/signup?role=student">Create a student account <ArrowRight size={15} /></Link>
        </article>
        <article id="teachers" className="landing-path teacher-path">
          <span className="landing-path-icon"><GraduationCap size={19} /></span>
          <div><h2>Here to teach?</h2><p>Apply to teach on iLearn. Teacher accounts are reviewed before publishing courses.</p></div>
          <div className="landing-path-actions">
            <Link className="primary-button" href="/signup?role=teacher">Join as a teacher <ArrowRight size={15} /></Link>
            <Link className="text-link" href="/login?role=teacher">Teacher log in</Link>
          </div>
        </article>
      </section>
      <footer className="landing-footer"><span>iLearn · A calmer way to learn and teach</span><Link href="/signup?role=teacher">Want to become a teacher?</Link></footer>
    </main>
  );
}
