import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const { translate, setUiLanguage, uiLocale } = await import("../src/client/i18n/index.ts");
const { requestSchema } = await import("../src/shared/contracts/workspace.ts");
const { defaults, materialize } = await import("../src/shared/workspace/model.ts");
const { buildLabs, newLab, newTopic } = await import("../src/shared/labs/labTree.ts");
const { LabLibrary } = await import("../src/client/labs/LabLibrary.tsx");
test("language preference round-trips and does not change content or enum values", () => {
  const profile = defaults("Miro").find(x => x.kind === "profile");
  for (const language of ["bg","en","ko"]) {
    const entry = requestSchema.parse({entry:{...profile,language},key:"profile",version:0}).entry;
    assert.equal(entry.language,language);
    assert.equal(entry.name,"Miro");
    assert.equal(materialize("Miro",[{key:"profile",version:1,data:JSON.stringify(entry)}]).items[0].language,language);
  }
  assert.equal(requestSchema.safeParse({entry:{...profile,language:"fr"},key:"profile",version:0}).success,false);
  assert.equal(translate("Настройки","en"),"Settings");
  assert.equal(translate("Настройки","ko"),"설정");
  assert.equal(translate("Настройки","bg"),"Настройки");
  assert.equal(translate("My private content","ko"),"My private content");
});
test("Labs renders translated studio while user content stays unchanged",()=>{
  const lab={...newLab(), name:"My actual lab"}, topic=newTopic(lab.id,"Моя реална тема");
  const ctx={labs:buildLabs([lab,topic],[]),projects:[],courses:[],cards:[],apps:[],boards:[],tasks:[],graph:{pairs:[]},prefs:{},api:{saving:false,data:{library:{items:[lab,topic]}}}};
  globalThis.window={};
  try {
    for(const [language,expected,locale] of [["en","Loading Studio…","en-GB"],["ko","스튜디오 불러오는 중…","ko-KR"],["bg","Зареждане на студиото…","bg-BG"]]){
      setUiLanguage(language);
      const html=renderToStaticMarkup(createElement(LabLibrary,{ ctx, detail:topic.id+"~exercise",tile:()=>null,renderCard:()=>null }));
      assert.ok(html.includes(expected),language);
      assert.doesNotMatch(html,/lab-nav/);
      assert.ok(html.includes(topic.name));
      assert.equal(uiLocale(),locale);
    }
  } finally {setUiLanguage("bg");delete globalThis.window;}
});
