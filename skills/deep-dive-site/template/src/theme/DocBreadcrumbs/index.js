// パンくずリストの上に、VS Code のエディターのタブを表示する（元の部品を包むだけ）
import React from 'react';
import DocBreadcrumbs from '@theme-original/DocBreadcrumbs';
import EditorTabs from '@site/src/components/vscode/EditorTabs';

export default function DocBreadcrumbsWrapper(props) {
  return (
    <>
      <EditorTabs />
      <DocBreadcrumbs {...props} />
    </>
  );
}
