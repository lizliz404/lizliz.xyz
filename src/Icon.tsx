import Github from 'iconoir/icons/github.svg?raw';
import X from 'iconoir/icons/x.svg?raw';
import RssFeed from 'iconoir/icons/rss-feed.svg?raw';
import Translate from 'iconoir/icons/translate.svg?raw';

const icons = { Github, X, RssFeed, Translate };
export type IconName = keyof typeof icons;
interface IconProps { name: IconName; size?: 'sm' | 'md' | 'lg' }
export function Icon(props: IconProps) {
  return <span class="iconoir" data-size={props.size ?? 'md'} aria-hidden="true" innerHTML={icons[props.name]}/>;
}
