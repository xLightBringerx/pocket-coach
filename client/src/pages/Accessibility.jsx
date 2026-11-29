const CONTACT_EMAIL = "support@example.com"; // replace with your PocketCoach support email

export default function Accessibility() {
  return (
    <article className="card legal-page">
      <h1>Accessibility</h1>
      <p className="muted">Last reviewed: November 2026</p>

      <h2>Our goal</h2>
      <p>
        PocketCoach should work for everyone, including people who use screen readers, keyboard
        navigation, zoom, voice control or other assistive technology. We aim to meet the Web Content
        Accessibility Guidelines (WCAG) 2.2 at Level AA.
      </p>

      <h2>What we've done</h2>
      <ul>
        <li>Every page can be used with a keyboard, with a visible focus outline and a "Skip to main content" link.</li>
        <li>Form fields have labels, and error messages are read out by screen readers.</li>
        <li>Text and buttons meet contrast requirements, and the site works when zoomed to 200%.</li>
        <li>Animations are turned off when your device is set to reduce motion.</li>
      </ul>

      <h2>Known limitations</h2>
      <ul>
        <li>
          Exercise demo links open videos on other websites, and some of those videos may not have
          captions. We're working on choosing captioned videos.
        </li>
      </ul>

      <h2>Tell us about a problem</h2>
      <p>
        If something is hard to use, please email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}
        with the page and what happened. We aim to reply within 5 business days.
      </p>
    </article>
  );
}