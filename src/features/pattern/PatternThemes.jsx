import './patternThemes.css';

// Presentation only: the stored theme name is rendered unchanged, at roughly
// three quarters of the previous card heading size, italic and centred.
export default function PatternThemes({ themes, language }) {
  return <ul className="pattern-themes">
    {themes.map(theme => <li key={theme.id} data-theme-id={theme.id} className="pattern-theme">
      <h3 className="pattern-theme-name">{theme[`display_name_${language}`]}</h3>
    </li>)}
  </ul>;
}