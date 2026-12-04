// サイト全体のデータ（ページの題名とパス、テストの一覧）を引く。
import useGlobalData, {usePluginData} from '@docusaurus/useGlobalData';

export function useSiteIndex() {
  const global = useGlobalData();
  const quiz = usePluginData('quiz-index') || {quizzes: [], titles: {}};
  const docsPlugin = global['docusaurus-plugin-content-docs']?.default;
  const docs = docsPlugin?.versions?.[0]?.docs || [];
  const pages = docs.map((d) => ({id: d.id, path: d.path, title: quiz.titles[d.id] || d.id.split('/').pop()}));
  const titleOf = (path) => {
    const p = path.replace(/\/$/, '') || '/';
    const hit = pages.find((x) => (x.path.replace(/\/$/, '') || '/') === p);
    return hit ? hit.title : null;
  };
  return {pages, quizzes: quiz.quizzes, titleOf};
}
