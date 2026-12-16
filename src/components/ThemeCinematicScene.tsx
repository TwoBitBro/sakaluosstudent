import type { ReactNode } from "react";

type ThemeCinematicSceneProps = { themeId: string };

function SceneSvg({ children }: { children: ReactNode }) {
  return (
    <svg className="theme-cinematic-art" viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid slice">
      {children}
    </svg>
  );
}

const scenes: Record<string, () => ReactNode> = {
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
      <defs>
        <linearGradient id="lavender-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#38315d" />
          <stop offset=".54" stopColor="#8273a8" />
          <stop offset="1" stopColor="#d2b9d1" />
        </linearGradient>
        <linearGradient id="lavender-hill" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#67547f" />
          <stop offset="1" stopColor="#332b4b" />
        </linearGradient>
        <radialGradient id="lavender-moonlight">
          <stop stopColor="#fff5ff" stopOpacity=".92" />
          <stop offset=".26" stopColor="#e9d7ff" stopOpacity=".34" />
          <stop offset="1" stopColor="#c8b3ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect className="lavender-sky" width="1000" height="800" />
      <circle className="lavender-moon-glow" cx="703" cy="232" r="240" />
      <circle className="lavender-moon" cx="703" cy="232" r="72" />
      <path className="lavender-ridge lavender-ridge-back" d="M0 508 127 409l112 54 144-112 133 119 144-142 147 115 106-59 127 96v320H0z" />
      <path className="lavender-ridge lavender-ridge-front" d="m0 585 147-73 121 51 149-86 106 75 153-69 132 64 112-44 80 46v251H0z" />
      <g className="lavender-field">
        <path d="M-20 742c180-77 355-57 519-4s324 49 521-17v119H-20z" />
        <path d="M-20 681c164-63 302-33 470 4s354 12 570-46" />
        <path d="M-20 704c179-52 337-7 497 20s327-8 543-65" />
      </g>
      <g className="lavender-stalks">
        <path d="M112 800V600m60 200V554m84 246V625m536 175V600m92 200V548m72 252V620" />
        <path d="m95 611 17-28 17 28zm49-42 17-31 17 31zm78 62 17-29 17 29zm510-21 17-30 17 30zm74-47 17-32 17 32zm61 77 17-30 17 30z" />
      </g>
      <g className="lavender-mist">
        <path d="M-60 562c152-78 269 61 416-4s265-56 394 5 212 11 330-28v155c-154 61-277-30-418 20s-286 57-424 1S30 710-60 741z" />
        <path d="M-40 645c134-66 258 39 395-7s261-30 390 20 203 18 306-14v96c-123 51-252-7-384 27s-250 35-382 1S79 766-40 799z" />
      </g>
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
      <defs>
        <linearGradient id="peach-orchard-sky" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#be7584" />
          <stop offset=".48" stopColor="#f3b49d" />
          <stop offset="1" stopColor="#ffe1bd" />
        </linearGradient>
        <linearGradient id="peach-bark" x1="0" y1="0" x2="1" y2=".3">
          <stop stopColor="#50312f" />
          <stop offset=".55" stopColor="#895747" />
          <stop offset="1" stopColor="#39272c" />
        </linearGradient>
        <radialGradient id="peach-blossom-light">
          <stop stopColor="#fff7df" />
          <stop offset=".4" stopColor="#ffd8d2" />
          <stop offset="1" stopColor="#ec9dad" />
        </radialGradient>
      </defs>
      <rect className="peach-orchard-sky" width="1000" height="800" />
      <circle className="peach-evening-sun" cx="760" cy="238" r="148" />
      <path className="peach-orchard-hill" d="M0 552c209-85 384-54 552 4s313 61 448-5v249H0z" />
      <path className="peach-tree-bough" d="M-46 745c181-78 302-197 426-341 85-99 172-155 303-184m-314 207c-39-104-26-197 31-280m42 227c102-9 183-59 254-151m-402 283c-4-91 20-158 82-219m-150 307c104-72 197-103 308-91" />
      <g className="peach-blossom-cluster">
        <g transform="translate(282 255)"><path d="M0-42c-32-53 24-76 42-31 50-37 82 20 35 48 40 48-15 80-47 36-49 37-82-18-34-47Z" /><circle r="9" /></g>
        <g transform="translate(463 343) scale(.8)"><path d="M0-42c-32-53 24-76 42-31 50-37 82 20 35 48 40 48-15 80-47 36-49 37-82-18-34-47Z" /><circle r="9" /></g>
        <g transform="translate(621 206) scale(.92)"><path d="M0-42c-32-53 24-76 42-31 50-37 82 20 35 48 40 48-15 80-47 36-49 37-82-18-34-47Z" /><circle r="9" /></g>
        <g transform="translate(700 390) scale(.72)"><path d="M0-42c-32-53 24-76 42-31 50-37 82 20 35 48 40 48-15 80-47 36-49 37-82-18-34-47Z" /><circle r="9" /></g>
        <g transform="translate(145 477) scale(.65)"><path d="M0-42c-32-53 24-76 42-31 50-37 82 20 35 48 40 48-15 80-47 36-49 37-82-18-34-47Z" /><circle r="9" /></g>
      </g>
      <g className="peach-orchard-leaves">
        <path d="M355 331c-81-13-117-61-105-124 72 12 109 53 105 124Zm118 15c22-78 69-111 131-91-20 68-62 100-131 91Zm-261 194c-78-20-106-66-87-126 69 19 101 60 87 126Zm461-174c31-72 81-94 139-61-29 64-75 87-139 61Z" />
      </g>
      <g className="peach-falling-petals">
        <ellipse cx="384" cy="195" rx="12" ry="23" />
        <ellipse cx="548" cy="278" rx="10" ry="20" />
        <ellipse cx="725" cy="310" rx="11" ry="22" />
        <ellipse cx="246" cy="388" rx="9" ry="18" />
        <ellipse cx="591" cy="469" rx="12" ry="22" />
      </g>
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
      <defs>
        <radialGradient id="army-night-sky">
          <stop offset="0" stopColor="#5c3f91" stopOpacity=".72" />
          <stop offset=".45" stopColor="#2b174e" stopOpacity=".44" />
          <stop offset="1" stopColor="#12091f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="army-star-body" x1=".18" y1=".08" x2=".82" y2=".95">
          <stop stopColor="#fffefc" />
          <stop offset=".26" stopColor="#eedcff" />
          <stop offset=".62" stopColor="#c397ff" />
          <stop offset="1" stopColor="#7950d2" />
        </linearGradient>
        <linearGradient id="army-star-edge" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".55" stopColor="#e6c6ff" />
          <stop offset="1" stopColor="#7950d2" />
        </linearGradient>
        <linearGradient id="army-meteor-tail" x1="0" y1="1" x2="0" y2="0">
          <stop stopColor="#ad7dff" stopOpacity="0" />
          <stop offset=".58" stopColor="#c8a8ff" stopOpacity=".32" />
          <stop offset="1" stopColor="#fff" stopOpacity=".95" />
        </linearGradient>
        <filter id="army-soft-glow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <rect className="army-celestial-veil" width="1000" height="800" fill="url(#army-night-sky)" />
      <path className="army-meteor-trail army-meteor-trail-wide" d="M554-92C539 45 512 135 508 279" />
      <path className="army-meteor-trail army-meteor-trail-mid" d="M554-92C539 45 512 135 508 279" />
      <path className="army-meteor-trail army-meteor-trail-core" d="M554-92C539 45 512 135 508 279" />
      <g className="army-star-flight">
        <path className="army-star-aura" d="m500 172 49 81 99-20-44 91 73 70-102 13-33 96-51-88-96 35 35-96-75-69 101-10z" />
        <path className="army-star-solid" d="m500 172 49 81 99-20-44 91 73 70-102 13-33 96-51-88-96 35 35-96-75-69 101-10z" />
        <path className="army-star-facet army-star-facet-light" d="m500 172 49 81-38 74-63-105z" />
        <path className="army-star-facet army-star-facet-lilac" d="m549 253 99-20-44 91-93 3z" />
        <path className="army-star-facet army-star-facet-deep" d="m604 324 73 70-102 13-5-82z" />
        <path className="army-star-facet army-star-facet-shadow" d="m575 407-33 96-51-88-96 35 35-96z" />
        <path className="army-star-glint" d="m478 216 18 42 43 15-43 15-18 43-15-43-42-15 42-15z" />
      </g>
      <ellipse className="army-impact-flare" cx="508" cy="404" rx="45" ry="28" />
      <g className="army-impact-rings">
        <ellipse cx="508" cy="404" rx="92" ry="31" />
        <ellipse cx="508" cy="404" rx="148" ry="51" />
        <ellipse cx="508" cy="404" rx="214" ry="74" />
      </g>
      <g className="army-stardust">
        <path d="M440 101 430 119m152-10 18-17M365 277l-20 6m295-67 22-10M401 486l-15 18m246-7 19 14" />
        <circle cx="435" cy="151" r="3" /><circle cx="588" cy="188" r="2.5" />
        <circle cx="386" cy="350" r="2" /><circle cx="642" cy="339" r="3" />
        <circle cx="445" cy="535" r="2.5" /><circle cx="594" cy="500" r="2" />
      </g>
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
  "demon-slayer-tanjiro": () => (
    <SceneSvg>
      <defs>
        <linearGradient id="demon-cloth-dye" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#153a32" />
          <stop offset=".48" stopColor="#285446" />
          <stop offset="1" stopColor="#102d29" />
        </linearGradient>
        <linearGradient id="demon-cloth-fold" x1="0" y1="0" x2="1" y2=".3">
          <stop stopColor="#b8d0b1" stopOpacity=".02" />
          <stop offset=".48" stopColor="#d8e6c6" stopOpacity=".18" />
          <stop offset="1" stopColor="#081d1a" stopOpacity=".2" />
        </linearGradient>
        <linearGradient id="demon-blade-steel" x1=".1" y1=".9" x2=".85" y2=".1">
          <stop stopColor="#334c58" />
          <stop offset=".3" stopColor="#e9f4f4" />
          <stop offset=".58" stopColor="#8ac4d5" />
          <stop offset=".82" stopColor="#fbffff" />
          <stop offset="1" stopColor="#687d89" />
        </linearGradient>
        <linearGradient id="demon-water-current" x1=".1" y1=".8" x2=".9" y2=".1">
          <stop stopColor="#7ee7f5" stopOpacity=".08" />
          <stop offset=".35" stopColor="#46c8e8" stopOpacity=".75" />
          <stop offset=".72" stopColor="#b9f4ff" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <pattern id="demon-cloth-weave" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M0 4H28M0 18H28M5 0V28M19 0V28" stroke="#d7e4c9" strokeOpacity=".09" strokeWidth="2" />
          <path d="m0 11 28 3M11 0l3 28" stroke="#081d1a" strokeOpacity=".18" strokeWidth="1.5" />
        </pattern>
        <clipPath id="demon-cloth-left">
          <path d="M0 0H792L760 58 730 101 742 151 690 205 681 251 638 300 651 350 598 403 584 447 544 502 557 551 500 606 491 652 448 705 466 755 448 800H0Z" />
        </clipPath>
        <clipPath id="demon-cloth-right">
          <path d="M792 0H1000V800H448L466 755 448 705 491 652 500 606 557 551 544 502 584 447 598 403 651 350 638 300 681 251 690 205 742 151 730 101 760 58Z" />
        </clipPath>
        <filter id="demon-water-glow" x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="11" />
        </filter>
      </defs>
      <rect className="demon-opening-light" width="1000" height="800" />
      <g className="demon-cloth-panel demon-cloth-left" clipPath="url(#demon-cloth-left)">
        <rect width="1000" height="800" fill="url(#demon-cloth-dye)" />
        <rect width="1000" height="800" fill="url(#demon-cloth-weave)" />
        <path className="demon-fabric-folds" d="M35 0 170 800M180 0 322 800M347 0 475 800M28 178c155 26 252 3 388-61M15 546c167-50 290-47 439 9" />
      </g>
      <g className="demon-cloth-panel demon-cloth-right" clipPath="url(#demon-cloth-right)">
        <rect width="1000" height="800" fill="url(#demon-cloth-dye)" />
        <rect width="1000" height="800" fill="url(#demon-cloth-weave)" />
        <path className="demon-fabric-folds" d="M642 0 780 800M812 0 922 800M1000 0 884 800M600 180c145 26 252 3 388-61M546 546c167-50 290-47 439 9" />
      </g>
      <g className="demon-water-current">
        <path className="demon-water-aura" d="M-30 645C150 489 185 398 303 454s182 57 262-80 176-223 273-165 125 196 211 125" />
        <path className="demon-water-body" d="M-30 645C150 489 185 398 303 454s182 57 262-80 176-223 273-165 125 196 211 125" />
        <path className="demon-water-foam" d="M-30 645C150 489 185 398 303 454s182 57 262-80 176-223 273-165 125 196 211 125" />
        <path className="demon-water-spray" d="m286 430-42-49m92 69 14-65m161 2 50-52m95-151 42-46m194 190 44-28" />
      </g>
      <path className="demon-cut-flash" d="M792 0 760 58 730 101 742 151 690 205 681 251 638 300 651 350 598 403 584 447 544 502 557 551 500 606 491 652 448 705 466 755 448 800" />
      <g className="demon-katana-flight">
        <path className="demon-katana-shadow" d="m161 757 31-71 492-571 60-50-22 75-492 572z" />
        <path className="demon-katana-blade" d="m192 686 492-571 60-50-22 75-492 571z" />
        <path className="demon-katana-edge" d="m214 674 474-552" />
        <path className="demon-katana-spine" d="m242 685 476-551" />
        <path className="demon-tsuba" d="m185 665 52 45-30 35-52-45z" />
        <path className="demon-hilt" d="m160 757 31-71 52 45-31 71z" />
        <path className="demon-hilt-wrap" d="m174 736 48 41m-36-69 48 42m-36-69 48 42" />
        <circle className="demon-pommel" cx="164" cy="759" r="13" />
      </g>
      <g className="demon-cut-sparks">
        <path d="m352 437 8 22 22 8-22 8-8 22-8-22-22-8 22-8z" />
        <path d="m617 234 6 17 17 6-17 6-6 17-6-17-17-6 17-6z" />
        <circle cx="494" cy="366" r="5" /><circle cx="689" cy="145" r="4" />
      </g>
    </SceneSvg>
  ),
  aot: () => (
    <SceneSvg>
      <defs>
        <linearGradient id="aot-storm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#11121b" />
          <stop offset=".58" stopColor="#44362f" />
          <stop offset="1" stopColor="#17141a" />
        </linearGradient>
        <linearGradient id="aot-wall-depth" x1="0" y1="0" x2="1" y2=".2">
          <stop stopColor="#33343a" />
          <stop offset=".18" stopColor="#77736d" />
          <stop offset=".5" stopColor="#514d4b" />
          <stop offset=".84" stopColor="#847b70" />
          <stop offset="1" stopColor="#282a31" />
        </linearGradient>
        <linearGradient id="aot-wall-crown" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#b2a596" />
          <stop offset="1" stopColor="#514d4a" />
        </linearGradient>
        <linearGradient id="aot-fracture-light" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff4d8" />
          <stop offset=".5" stopColor="#f4a35f" />
          <stop offset="1" stopColor="#e45537" />
        </linearGradient>
        <pattern id="aot-stonework" width="220" height="148" patternUnits="userSpaceOnUse">
          <rect width="220" height="148" fill="url(#aot-wall-depth)" />
          <path d="M0 4H220M0 73H220M0 145H220M0 5 38 2l6 68H0m44 1 4-70 79 4-3 65m0 1 2-67 88-4 3 71M0 74l73 2-2 68m1-68 70-3 4 72m0-69 74-4" fill="none" stroke="#26282e" strokeOpacity=".78" strokeWidth="5" />
          <path d="M7 11 34 8m28 7 47-5m30 7 50-5M8 83l38-5m44 9 27-4m26 6 59-9M9 132l47-5m35 8 45-6m33 7 37-6" fill="none" stroke="#ded0bb" strokeOpacity=".17" strokeWidth="3" />
          <path d="m22 37 18-9m73 24 16-10m53-18 17 10m-155 67 19-9m91 37 20-12m27-69 15-6" fill="none" stroke="#191d23" strokeOpacity=".38" strokeWidth="2" />
        </pattern>
        <filter id="aot-dust-volume" x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="17" />
        </filter>
      </defs>
      <g className="aot-environment">
        <rect width="1000" height="800" fill="url(#aot-storm-sky)" />
        <path className="aot-storm-clouds" d="M-50 214c100-97 185-48 257-108 81-67 175-34 229 9 82-57 167-41 231 17 86-21 177 1 268 78v154H-50z" />
        <path className="aot-cityline" d="m0 480 78-64 51 46 69-86 83 92 92-111 58 74 75-71 87 95 76-113 92 96 62-71 97 91 89-62 55 49v180H0z" />
        <path className="aot-distant-light" d="M-40 548c204-96 390-90 578-8s336 68 506-20" />
      </g>
      <g className="aot-wall-structure">
        <path className="aot-wall-shadow" d="m-40 256 1050-96v680H-40z" />
        <path className="aot-wall-side" d="m-40 256 104-42v626H-40z" />
        <path className="aot-wall-face" d="m54 214 956-54v680H54z" />
        <path className="aot-wall-top" d="m-40 256 104-42 956-54-87 55z" />
        <path className="aot-wall-wear" d="M70 324c90-16 128-7 196-24m86 9 88-8m159-27 79-2m-549 175 114-11m247 5 131-9m-297 211 93-13m277 9 90-14m-597 101 60-10m445-444 77-6" />
        <g className="aot-crack-stage aot-crack-stage-one">
          <path d="m490 236-28 100 48 46-76 72 49 58-62 72" />
          <path d="m510 414 77-66-14-61 62-49 25-71" />
          <path d="m456 454-83-33-46 47m218 44 92 31 51-39" />
        </g>
        <g className="aot-crack-stage aot-crack-stage-two">
          <path d="m490 236-28 100 48 46-76 72 49 58-62 72 38 62-50 89 65 84" />
          <path d="m510 414 77-66-14-61 62-49 25-71m-118 181 28 82-72 49 50 64-24 63 77 80" />
          <path d="m456 454-83-33-46 47-70-12m228 108-98 8-47 60m329-147 92 31 51-39 79 17" />
        </g>
        <path className="aot-crack-heat" d="m490 236-28 100 48 46-76 72 49 58-62 72 38 62-50 89 65 84m36-405 77-66-14-61 62-49 25-71m-135 337 28 82-72 49 50 64-24 63 77 80" />
        <g className="aot-wall-break">
          <path d="m420 371 74-44 42 86-74 48z" />
          <path d="m530 395 85-54 44 87-78 52z" />
          <path d="m378 493 88-53 53 89-94 47z" />
          <path d="m521 513 92-35 42 87-86 53z" />
          <path d="m414 621 92-57 46 81-85 56z" />
          <path d="m578 632 72-40 46 70-71 48z" />
        </g>
      </g>
      <g className="aot-flying-debris">
        <g className="aot-rock rock-one"><path d="m440 353 35-24 48 19-11 60-44 6z" /><path d="m440 353 28 61-44 23 10-54z" /></g>
        <g className="aot-rock rock-two"><path d="m566 365 47-31 31 22-5 50-49 9z" /><path d="m566 365 24 50-39 27 3-43z" /></g>
        <g className="aot-rock rock-three"><path d="m384 492 42-31 54 28-8 49-58 13z" /><path d="m384 492 30 59-45 21 3-49z" /></g>
        <g className="aot-rock rock-four"><path d="m552 516 47-39 49 27-9 54-57 16z" /><path d="m552 516 30 58-43 27 5-51z" /></g>
        <g className="aot-rock rock-five"><path d="m465 647 43-34 54 29-8 55-62 15z" /><path d="m465 647 24 63-45 25 4-53z" /></g>
        <g className="aot-rock rock-six"><path d="m633 622 38-29 48 25-6 44-51 19z" /><path d="m633 622 29 59-43 21 3-49z" /></g>
      </g>
      <g className="aot-dust-clouds">
        <ellipse cx="474" cy="496" rx="184" ry="36" />
        <ellipse cx="570" cy="544" rx="223" ry="44" />
        <ellipse cx="390" cy="591" rx="165" ry="31" />
        <ellipse cx="647" cy="450" rx="149" ry="29" />
      </g>
      <path className="aot-breach-flash" d="m500 190 17 191 119-76-96 137 185-1-186 47 131 111-156-78-14 186-31-184-128 130 91-157-185 20 179-66-139-111 164 76z" />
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

export default function ThemeCinematicScene({ themeId }: ThemeCinematicSceneProps) {
  const renderScene = scenes[themeId];
  if (!renderScene) {
    throw new Error(`Missing cinematic scene for theme "${themeId}".`);
  }

  return (
    <div className={`theme-cinematic-scene scene-${themeId}`} data-scene={themeId} aria-hidden="true">
      {renderScene()}
    </div>
  );
}
