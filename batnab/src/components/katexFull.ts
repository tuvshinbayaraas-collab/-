// KaTeX and its styles in one chunk, downloaded by katexLoad only when math is shown.
import katex from 'katex';
import css from 'katex/dist/katex.min.css?inline';

const style = document.createElement('style');
style.textContent = css;
document.head.appendChild(style);

export default katex;
