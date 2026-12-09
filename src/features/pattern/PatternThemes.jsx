import './patternThemes.css';

// Presentation only: the localized theme name is rendered unchanged.
export default function PatternThemes({ themes, language }) {
  return <ul className="pattern-themes">
    {themes.map(theme => <li key={theme.id} data-theme-id={theme.id} className="pattern-theme">
      <h3 className="pattern-theme-name">{theme[`display_name_${language}`]}</h3>
    </li>)}
  </ul>;
}