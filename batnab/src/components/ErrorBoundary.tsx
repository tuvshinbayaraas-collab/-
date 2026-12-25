import {Component, type ReactNode} from 'react';
import {isChunkError, reloadForUpdate} from '../lib/update';

interface State {
  error: unknown;
  /** Reloading onto the new version right now. */
  reloading: boolean;
}

/**
 * A message instead of a blank page when part of the site fails to load or show. After an update it reloads onto the
 * new version by itself; without internet, once the internet is back; otherwise it offers a reload.
 */
export default class ErrorBoundary extends Component<{children: ReactNode; resetKey?: string}, State> {
  state: State = {error: null, reloading: false};

  static getDerivedStateFromError(error: unknown) {
    return {error};
  }

  componentDidCatch(error: unknown) {
    if (isChunkError(error)) this.setState({reloading: reloadForUpdate()});
  }

  componentDidMount() {
    window.addEventListener('online', this.back);
  }

  componentWillUnmount() {
    window.removeEventListener('online', this.back);
  }

  back = () => {
    if (this.state.error) location.reload();
  };

  // Going to another page clears the message.
  componentDidUpdate(prev: {resetKey?: string}) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({error: null, reloading: false});
  }

  render() {
    const {error, reloading} = this.state;
    if (!error) return this.props.children;
    const [title, text] = reloading
      ? ['Сайт шинэчлэгдсэн байна', 'Шинэ хувилбарыг ачаалж байна…']
      : !navigator.onLine
        ? ['Интернэт алга', 'Холбогдоход хуудас өөрөө гарч ирнэ.']
        : isChunkError(error)
          ? ['Хуудсыг ачаалж чадсангүй', 'Дахин ачаалаад үзээрэй.']
          : ['Алдаа гарлаа', 'Хуудсаа дахин ачаалаад үзээрэй.'];
    return (
      <div className="flex flex-col items-center px-4 py-24 text-center">
        <p className="text-lg font-semibold">{title}</p>
        <p className="mt-1 text-sm text-neutral-400">{text}</p>
        {!reloading && (
          <button onClick={() => location.reload()} className="btn btn-main press mt-5">
            Дахин ачаалах
          </button>
        )}
      </div>
    );
  }
}
