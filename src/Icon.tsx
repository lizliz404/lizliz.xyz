import Github from 'iconoir/icons/github.svg?raw';
import Gamepad from 'iconoir/icons/gamepad.svg?raw';
import Pause from 'iconoir/icons/pause.svg?raw';
import Play from 'iconoir/icons/play.svg?raw';
import Restart from 'iconoir/icons/restart.svg?raw';
import Undo from 'iconoir/icons/undo.svg?raw';
import X from 'iconoir/icons/x.svg?raw';
import RssFeed from 'iconoir/icons/rss-feed.svg?raw';
import Translate from 'iconoir/icons/translate.svg?raw';
import Search from 'iconoir/icons/search.svg?raw';
import Xmark from 'iconoir/icons/xmark.svg?raw';
import SoundHigh from 'iconoir/icons/sound-high.svg?raw';
import ArrowUp from 'iconoir/icons/arrow-up.svg?raw';
import ArrowLeft from 'iconoir/icons/arrow-left.svg?raw';

const icons = { Github, Gamepad, Pause, Play, Restart, Undo, X, RssFeed, Translate, Search, Xmark, SoundHigh, ArrowUp, ArrowLeft };
export type IconName = keyof typeof icons;
interface IconProps { name: IconName; size?: 'sm' | 'md' | 'lg' }
export function Icon(props: IconProps) {
  return <span class="iconoir" data-size={props.size ?? 'md'} aria-hidden="true" innerHTML={icons[props.name]}/>;
}
