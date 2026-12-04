// Mermaid（12.3）の図の箱からマウスを離すと、吹き出しを消すために selection.transition() が呼ばれる。
// サイトの変換で d3-transition が読み込まれず「tooltipElem.transition is not a function」になるため、
// ここで読み込んで d3-selection に transition() を登録する（2026-11-17）。
import 'd3-transition';
