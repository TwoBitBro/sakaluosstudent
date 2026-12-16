import type { ReactNode } from "react";

type ThemeCinematicSceneProps = {
  themeId: string;
  variant: "water" | "flame";
};

function SceneSvg({ children }: { children: ReactNode }) {
  return (
    <svg className="theme-cinematic-art" viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid slice">
      {children}
    </svg>
  );
}

const scenes: Record<string, (variant: ThemeCinematicSceneProps["variant"]) => ReactNode> = {
  purple: () => (
    <SceneSvg>
      <circle className="crystal-energy-ring" cx="500" cy="410" r="220" />
      <g className="crystal-core">
        <polygon points="500,120 630,320 580,610 420,610 370,320" />
        <path d="M500 120 500 610M370 320 630 320M420 610 500 430 580 610" />
      </g>
      <path className="crystal-faults" d="m499 220 54 86-47 42 62 62-68 28 31 84m-110-242 61 68-45 60 51 60" />
      <circle className="crystal-spark" cx="500" cy="410" r="18" />
    </SceneSvg>
  ),
  midnight: () => (
    <SceneSvg>
      <g className="storm-cloud">
        <path d="M120 335c0-64 59-112 128-99 31-104 181-113 226-17 72-37 163 11 163 94 82-6 145 47 145 112H120z" />
      </g>
      <path className="lightning-bolt" d="m546 317-104 208h83l-64 174 189-252h-96l75-130z" />
      <path className="lightning-echo" d="m257 400-53 93h52l-34 90 107-124h-56l42-59z" />
      <circle className="storm-flash" cx="520" cy="420" r="270" />
    </SceneSvg>
  ),
  emerald: () => (
    <SceneSvg>
      <circle className="emerald-seed" cx="500" cy="390" r="28" />
      <path className="emerald-roots" d="M500 420v112m0-60-96 66m96-31 94 31m-94-46-31 108m31-56 34 61" />
      <path className="emerald-vine" d="M500 416c-145-12-235-112-184-212 16 93 98 99 161 130-55-151 54-240 145-235-53 82-70 153-94 226 70-105 174-92 207-35-82 5-136 48-196 107" />
      <path className="emerald-leaves" d="M319 212c40 9 61 37 61 78-39-5-64-31-61-78Zm303-30c-36 19-50 52-40 91 37-14 55-46 40-91Zm98 88c-42 2-68 25-76 64 41 2 70-19 76-64Z" />
    </SceneSvg>
  ),
  amoled: () => (
    <SceneSvg>
      <rect className="void-darkness" width="1000" height="800" />
      <path className="void-light-line" d="M105 410h790" />
      <circle className="void-light-ring" cx="500" cy="410" r="280" />
      <path className="void-light-reveal" d="M500 410 500 140m0 540V410m0 0L260 250m240 160 240-160M500 410 245 570m255-160 255 160" />
    </SceneSvg>
  ),
  sunset: () => (
    <SceneSvg>
      <circle className="ember-sun" cx="510" cy="410" r="125" />
      <path className="ember-orbit" d="M168 469c36-180 234-290 421-225s283 246 172 385-379 138-500 31" />
      <path className="ember-orbit ember-orbit-secondary" d="M260 210c152-81 383-21 479 122s44 295-84 362" />
      <g className="ember-sparks"><circle cx="185" cy="468" r="10" /><circle cx="753" cy="225" r="7" /><circle cx="790" cy="576" r="12" /><circle cx="295" cy="666" r="6" /></g>
    </SceneSvg>
  ),
  sakura: () => (
    <SceneSvg>
      <path className="sakura-branch" d="M60 170c221 47 325 145 475 229s266 142 424 184M274 238c-27-91-5-151 61-198m92 399c20-98 77-151 163-158m-48 61c16-87 69-132 153-137" />
      <g className="sakura-blossoms">
        <path d="M303 82c-31-47 35-77 49-28 33-38 78 13 34 40 37 28-8 73-40 39-35 42-81-7-43-39Z" />
        <path d="M565 441c-29-42 30-69 43-25 30-34 69 11 30 35 33 25-7 65-35 35-31 37-71-7-38-35Z" />
        <path d="M792 309c-23-35 26-57 37-21 25-29 60 10 26 31 28 21-6 55-30 30-26 31-61-6-33-30Z" />
      </g>
      <g className="sakura-petals"><ellipse cx="198" cy="402" rx="14" ry="25" /><ellipse cx="710" cy="529" rx="11" ry="21" /><ellipse cx="448" cy="170" rx="12" ry="23" /></g>
    </SceneSvg>
  ),
  lavender: () => (
    <SceneSvg>
      <path className="butterfly-trail" d="M112 624c164-176 210 88 372-103s190-214 390-103" />
      <g className="lavender-butterfly">
        <path d="M500 386c-25-91-161-155-172-64-8 69 85 103 172 91-25 79-108 113-153 66-39-42 12-106 153-91Zm0 0c25-91 161-155 172-64 8 69-85 103-172 91 25 79 108 113 153 66 39-42-12-106-153-91Z" />
        <ellipse cx="500" cy="404" rx="12" ry="66" />
        <path className="butterfly-antenna" d="m494 349-35-48m47 48 35-48" />
      </g>
      <circle className="butterfly-glint" cx="500" cy="403" r="155" />
    </SceneSvg>
  ),
  sunshine: () => (
    <SceneSvg>
      <path className="sunrise-horizon" d="M0 594h1000v206H0z" />
      <g className="sunrise-rays">
        <path d="M500 410 72 192m428 218L202 66m298 344L410 0m90 410L594 0m-94 410L798 66m-298 344 430-218" />
      </g>
      <circle className="sunrise-sun" cx="500" cy="594" r="154" />
      <path className="sunrise-reflection" d="M390 648h220m-190 42h160m-126 42h92" />
    </SceneSvg>
  ),
  ocean: () => (
    <SceneSvg>
      <path className="ocean-wave ocean-wave-back" d="M-50 435c180-175 325-175 500 0s320 175 600 0v420H-50z" />
      <path className="ocean-wave ocean-wave-front" d="M-60 510c210-190 360-190 560 0s340 190 560 0v340H-60z" />
      <path className="ocean-foam" d="M-30 504c210-183 360-183 560 0s340 183 560 0" />
      <g className="ocean-droplets"><circle cx="205" cy="318" r="11" /><circle cx="766" cy="274" r="8" /><circle cx="668" cy="390" r="14" /><circle cx="356" cy="264" r="7" /></g>
      <circle className="ocean-ripple" cx="500" cy="504" r="115" />
    </SceneSvg>
  ),
  mint: () => (
    <SceneSvg>
      <circle className="mint-seed" cx="500" cy="604" r="23" />
      <path className="mint-roots" d="M500 620v81m0-46-101 52m101-31 103 34" />
      <path className="mint-stem" d="M500 608V285" />
      <g className="mint-leaf mint-leaf-left"><path d="M500 457c-117-13-188-81-190-171 102 11 167 72 190 171Z" /></g>
      <g className="mint-leaf mint-leaf-right"><path d="M500 371c27-119 104-186 198-183-21 103-89 166-198 183Z" /></g>
      <path className="mint-leaf-veins" d="m500 457-129-137m129 51 137-135" />
    </SceneSvg>
  ),
  peach: () => (
    <SceneSvg>
      <circle className="peach-flower-center" cx="500" cy="406" r="56" />
      <g className="peach-flower-petals">
        <ellipse cx="500" cy="268" rx="54" ry="124" />
        <ellipse cx="500" cy="268" rx="54" ry="124" transform="rotate(72 500 406)" />
        <ellipse cx="500" cy="268" rx="54" ry="124" transform="rotate(144 500 406)" />
        <ellipse cx="500" cy="268" rx="54" ry="124" transform="rotate(216 500 406)" />
        <ellipse cx="500" cy="268" rx="54" ry="124" transform="rotate(288 500 406)" />
      </g>
      <path className="peach-stem" d="M500 548v174m0-78-122-59m122 34 119-75" />
      <circle className="peach-pollen" cx="500" cy="406" r="120" />
    </SceneSvg>
  ),
  rosegold: () => (
    <SceneSvg>
      <g className="rosegold-sheets">
        <path d="M-60 180 730 75l345 160-801 119z" />
        <path d="m-60 334 801-119 304 171-807 141z" />
        <path d="m-40 520 807-134 282 177-802 170z" />
      </g>
      <path className="rosegold-light-sweep" d="M80 660 857 90" />
      <g className="rosegold-glints"><circle cx="735" cy="200" r="8" /><circle cx="341" cy="499" r="6" /><circle cx="846" cy="554" r="10" /></g>
    </SceneSvg>
  ),
  light: () => (
    <SceneSvg>
      <g className="prism-core">
        <path d="M500 115 810 650H190z" />
        <path d="m500 115 6 535M190 650l316-310 304 310M500 115l-77 535" />
      </g>
      <path className="prism-beam prism-beam-left" d="M500 382 82 206" />
      <path className="prism-beam prism-beam-right" d="m500 382 418-176" />
      <circle className="prism-flare" cx="500" cy="380" r="80" />
    </SceneSvg>
  ),
  army: () => (
    <SceneSvg>
      <path className="army-star-trail" d="M500-80c-28 166 48 291-5 490" />
      <g className="army-falling-star">
        <path d="m500 252 47 102 112 13-84 76 23 111-98-55-98 55 23-111-84-76 112-13z" />
        <circle cx="500" cy="408" r="132" />
      </g>
      <circle className="army-impact-wave" cx="500" cy="456" r="86" />
      <g className="army-glass-shards"><path d="m250 328 45 90-77-15z" /><path d="m746 298 69 18-51 64z" /><path d="m326 581 35 74-70-16z" /><path d="m672 563 82-35-29 87z" /></g>
    </SceneSvg>
  ),
  "army-love-yourself": () => (
    <SceneSvg>
      <circle className="love-heart-ring" cx="500" cy="410" r="255" />
      <g className="love-heart">
        <path d="M500 650 254 419C89 265 310 117 500 305c190-188 411-40 246 114Z" />
        <path className="love-heart-veins" d="m500 310 0 250m-143-116 142 91 145-88m-215-93 70 51 70-51" />
      </g>
      <g className="love-heart-particles"><path d="M171 251c-28-18-8-50 16-28 25-22 44 10 16 28l-16 17z" /><path d="M779 526c-22-14-6-39 13-22 20-17 35 8 13 22l-13 13z" /><path d="M315 679c-18-12-5-31 10-18 16-13 28 7 10 18l-10 10z" /></g>
    </SceneSvg>
  ),
  "army-map-soul": () => (
    <SceneSvg>
      <g className="cosmic-portal">
        <ellipse cx="500" cy="408" rx="320" ry="230" />
        <ellipse cx="500" cy="408" rx="254" ry="179" />
        <ellipse cx="500" cy="408" rx="180" ry="124" />
      </g>
      <path className="cosmic-spiral" d="M500 410c75-115 227-45 162 65-51 87-177 29-112-31 34-31 81 8 48 31" />
      <g className="cosmic-stars"><path d="m192 225 12 35 35 12-35 12-12 35-12-35-35-12 35-12z" /><path d="m790 552 9 26 26 9-26 9-9 26-9-26-26-9 26-9z" /><circle cx="729" cy="228" r="8" /><circle cx="276" cy="578" r="7" /></g>
      <circle className="cosmic-core" cx="500" cy="408" r="34" />
    </SceneSvg>
  ),
  "army-spring-day": () => (
    <SceneSvg>
      <rect className="spring-frost" width="1000" height="800" />
      <path className="spring-ice-edge" d="M0 0h210L0 232zm1000 0H790l210 232zM0 800h210L0 568zm1000 0H790l210-232z" />
      <circle className="spring-sun" cx="500" cy="362" r="110" />
      <path className="spring-melt" d="M160 300c40 78 45 126 0 170-45-44-40-92 0-170Zm680 7c36 72 40 116 0 156-40-40-36-84 0-156Z" />
      <g className="spring-blossoms"><path d="M300 500c-25-38 27-60 38-23 27-28 59 9 26 30 27 21-6 52-29 29-25 30-58-6-32-29z" /><path d="M700 554c-22-33 24-53 34-20 23-25 52 8 23 26 24 18-5 46-26 25-22 26-51-5-28-25z" /></g>
      <g className="spring-snow"><circle cx="210" cy="180" r="8" /><circle cx="760" cy="242" r="6" /><circle cx="620" cy="170" r="9" /><circle cx="360" cy="260" r="6" /></g>
    </SceneSvg>
  ),
  "army-dynamite": () => (
    <SceneSvg>
      <g className="disco-beams"><path d="M500 274 76 74v650l424-275zM500 274 924 74v650L500 449z" /></g>
      <g className="disco-ball">
        <circle cx="500" cy="398" r="150" />
        <path d="M350 398h300M377 324h246M377 472h246M500 248v300M425 267c60 81 60 181 0 263m150-263c-60 81-60 181 0 263" />
      </g>
      <g className="disco-confetti"><path d="m190 190 58 16-35 48z" /><path d="m772 218 46 37-58 24z" /><rect x="178" y="540" width="35" height="35" transform="rotate(24 195 557)" /><path d="m790 564 64 8-41 47z" /><circle cx="312" cy="284" r="12" /><circle cx="700" cy="620" r="14" /></g>
    </SceneSvg>
  ),
  "demon-slayer-tanjiro": (variant) => (
    <SceneSvg>
      <g className="demon-cloth">
        <path d="M0 150h1000v500H0z" />
        <path d="M0 150h250v250H0zm500 0h250v250H500zM250 400h250v250H250zm500 0h250v250H750z" />
      </g>
      <path className="demon-water-ribbon ribbon-one" d="M-50 625c145-245 256 104 423-105S675 202 1050 365" />
      <path className="demon-water-ribbon ribbon-two" d="M-30 486c174-210 222 80 403-65s329-167 657-55" />
      <path className="demon-flame-ribbon flame-one" d="M-40 608c114-210 173-32 292-188s204-246 361-184-78 147 40 170 245-122 399-202" />
      <path className="demon-flame-ribbon flame-two" d="M-20 720c147-174 167-45 281-157s213-190 338-132 107 44 227-105" />
      <path className="demon-slash" d="M178 724 833 91" />
      <g className="demon-katana"><path d="m168 695 505-488 36 37-505 488z" /><path d="m168 695-69 58 101-26-32-32zm533-481 31-61 7 87z" /><path d="m211 653 42 44" /></g>
      <g className="demon-sparks"><path d="m307 421 13 33 33 13-33 13-13 33-13-33-33-13 33-13z" /><path d="m692 270 9 23 23 9-23 9-9 23-9-23-23-9 23-9z" /></g>
      <rect className={`demon-element demon-element-${variant}`} width="1000" height="800" />
    </SceneSvg>
  ),
  aot: () => (
    <SceneSvg>
      <g className="aot-wall">
        <path d="M0 250h1000v570H0z" />
        <path className="aot-bricks" d="M0 340h1000M0 470h1000M0 600h1000M0 730h1000M160 250v90m240-90v90m240-90v90m240-90v90M70 340v130m250-130v130m250-130v130m250-130v130m-640 130v130m260-130v130m260-130v130M160 600v130m240-130v130m240-130v130m240-130v130" />
        <path className="aot-cracks" d="m496 252-23 102 51 59-76 75 55 69-94 70 42 101m34-476 78 81-46 78 73 66-29 82 60 93m-196-104-78-36-59 41m243-140 90-27" />
        <path className="aot-crack-glow" d="m496 252-23 102 51 59-76 75 55 69-94 70 42 101m34-476 78 81-46 78 73 66-29 82 60 93" />
      </g>
      <g className="aot-fragments">
        <path className="aot-fragment fragment-one" d="m372 355 86-34 39 70-85 53z" />
        <path className="aot-fragment fragment-two" d="m555 390 88-32 55 74-83 54z" />
        <path className="aot-fragment fragment-three" d="m421 530 80-26 43 66-80 51z" />
        <path className="aot-fragment fragment-four" d="m606 548 75-38 50 62-78 48z" />
        <path className="aot-fragment fragment-five" d="m305 465 50-26 38 48-49 42z" />
      </g>
      <g className="aot-dust"><circle cx="274" cy="450" r="16" /><circle cx="710" cy="408" r="12" /><circle cx="355" cy="630" r="18" /><circle cx="690" cy="674" r="10" /><circle cx="554" cy="294" r="9" /></g>
    </SceneSvg>
  ),
  "warm-greige": () => (
    <SceneSvg>
      <g className="paper-layers">
        <path d="M70 168 740 80l240 121-661 129z" />
        <path d="m110 284 661-126 206 148-682 136z" />
        <path d="m80 452 682-124 230 168-689 140z" />
      </g>
      <path className="paper-fold" d="m740 80 37 78 130 148" />
      <path className="paper-edge-light" d="M110 284 771 158l206 148m-897 146 682-124 230 168" />
    </SceneSvg>
  ),
  "steel-grey": () => (
    <SceneSvg>
      <g className="steel-panels">
        <path className="steel-panel panel-one" d="M0 90h390v620H0z" />
        <path className="steel-panel panel-two" d="M610 90h390v620H610z" />
        <path className="steel-panel panel-three" d="M390 248h220v304H390z" />
      </g>
      <g className="steel-gears"><circle cx="500" cy="400" r="92" /><circle cx="500" cy="400" r="37" /><path d="M500 282v-42m0 320v-42m118-118h-42m-152 0h-42m201-83-30 30m-106 106-30 30m0-166 30 30m106 106 30 30" /></g>
      <path className="steel-light-sweep" d="M70 668 932 122" />
    </SceneSvg>
  ),
  "sage-grey": () => (
    <SceneSvg>
      <g className="sage-forest">
        <path d="M180 680V260l-105 178h71L65 578h104v102zm320 0V168L350 398h100L326 596h155v84zm322 0V236L698 438h96L688 602h124v78z" />
        <path d="M274 680V388l-78 132h54l-65 116h89z" />
      </g>
      <g className="sage-mist"><path d="M-50 530c170-105 340 78 520-6s341-90 580 4v154H-50z" /><path d="M-40 614c173-89 335 38 496-20s349-59 584 5v112H-40z" /></g>
      <g className="sage-leaves"><path d="M730 270c52-41 100-31 124 23-50 38-98 29-124-23Zm-520 87c46-45 94-40 124 11-45 43-94 38-124-11Z" /></g>
    </SceneSvg>
  ),
  "mauve-grey": () => (
    <SceneSvg>
      <path className="mauve-curtain curtain-left" d="M0 0h520v800H0z" />
      <path className="mauve-curtain curtain-right" d="M1000 0H480v800h520z" />
      <path className="mauve-curtain-folds" d="M112 0v800m112-800v800m112-800v800m552-800v800M776 0v800M664 0v800" />
      <circle className="mauve-backlight" cx="500" cy="410" r="195" />
    </SceneSvg>
  ),
  "concrete-grey": () => (
    <SceneSvg>
      <g className="concrete-panels">
        <path className="concrete-panel panel-one" d="M0 0h420L0 370z" />
        <path className="concrete-panel panel-two" d="M1000 0H580l420 370z" />
        <path className="concrete-panel panel-three" d="M0 800V430l420 370z" />
        <path className="concrete-panel panel-four" d="M1000 800V430L580 800z" />
        <path className="concrete-panel panel-core" d="m500 205 210 195-210 195-210-195z" />
      </g>
      <path className="concrete-seams" d="M0 370 500 400 1000 370M0 430l500-30 500 30" />
      <g className="concrete-dust"><circle cx="224" cy="344" r="9" /><circle cx="786" cy="363" r="12" /><circle cx="400" cy="556" r="8" /><circle cx="660" cy="583" r="10" /></g>
    </SceneSvg>
  ),
};

export default function ThemeCinematicScene({ themeId, variant }: ThemeCinematicSceneProps) {
  const renderScene = scenes[themeId];
  if (!renderScene) {
    throw new Error(`Missing cinematic scene for theme "${themeId}".`);
  }

  return (
    <div className={`theme-cinematic-scene scene-${themeId}`} data-scene={themeId} data-variant={variant} aria-hidden="true">
      {renderScene(variant)}
    </div>
  );
}
