// What the page says when the artist data is empty, slow, old or missing, and what the visitor can still do.
// See each one: ?state=empty, ?state=slow, ?state=old, ?state=error after the address of the first screen.
import { day } from './view.js';
export const SLOW_AFTER = 4000, OLD_AFTER_DAYS = 14;
export const notices = {
  empty: { title: '이번 자료에 가수가 없습니다.', text: '적은 말과 단추로 노래를 고릅니다. AI들이 쓴 말은 다음 측정이 나오면 다시 붙습니다.' },
  slow: { text: '가수 자료를 받는 데 시간이 걸리고 있습니다. 노래는 지금도 들을 수 있습니다.' },
  old: (days, week) => ({ title: `AI 답 자료가 ${days}일 전 것입니다.`, text: `새 주 자료를 아직 받지 못해 ${day(week)}에 잰 값으로 보여 드립니다.` }),
  error: { title: '가수 자료를 받지 못했습니다.', text: '노래는 그대로 들을 수 있습니다. AI들이 쓴 말만 빠집니다.', retry: true },       // with a "다시 하기" button
  song: { title: '노래를 받지 못했습니다.', text: '인터넷을 확인하고 다시 눌러 주세요. 적은 내용은 그대로 있습니다.', retry: true },
  blank: { title: '아직 비어 있습니다.', text: '어떤 노래를 원하는지 적거나 레퍼런스를 하나 넣어 주세요.' },
  play: online => online ? { title: '다시 연주하지 못했습니다.', text: '이 기기의 메모리가 모자랄 수 있습니다. 위의 원래 연주는 그대로 들립니다.', retry: true } : { title: '인터넷이 끊겼습니다.', text: '연결한 뒤 다시 눌러 주세요.', retry: true },
};
export const noticeHtml = n => `<p role="status">${n.title ? `<b>${n.title}</b> ` : ''}${n.text}</p>${n.retry ? '<button type="button">다시 하기</button>' : ''}`;
