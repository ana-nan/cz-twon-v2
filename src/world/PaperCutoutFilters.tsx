import { memo } from 'react';
import { paperFilterMarkup } from './paperCutoutStyle';

const definitions = { __html: paperFilterMarkup() };
export const PaperCutoutFilters = memo(function PaperCutoutFilters() {
  return <svg className="town-paper-definitions" width="0" height="0" aria-hidden="true" focusable="false"
    dangerouslySetInnerHTML={definitions}/>;
});
