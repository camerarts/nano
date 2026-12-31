import React from 'react';

interface State {
  hasError: boolean;
  message: string;
  resetKey: number;
}

interface Props {
  children: React.ReactNode;
}

/** 兜底：任何渲染异常都不再整页白屏，给用户一个可恢复的入口 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, message: '', resetKey: 0 };
  private children: React.ReactNode;
  // 项目未安装 @types/react，React.Component 被解析为 any，这里补上运行时存在的 setState 类型
  declare setState: (updater: Partial<State> | ((prev: State) => Partial<State>)) => void;

  constructor(props: Props) {
    super(props);
    this.children = props.children;
  }

  static getDerivedStateFromError(error: unknown): Partial<State> {
    const message = error instanceof Error ? error.message : String(error ?? '未知错误');
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    console.error('[App] 渲染异常已拦截：', error);
  }

  private handleRetry = () => {
    this.setState(prev => ({ hasError: false, message: '', resetKey: prev.resetKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-banana-yellow flex items-center justify-center p-6 font-sans">
          <div className="bg-white border-2 border-black shadow-neo p-6 md:p-8 max-w-md w-full">
            <h1 className="text-xl md:text-2xl font-black mb-2">页面出了点问题</h1>
            <p className="text-sm text-gray-700 mb-3">
              刚才的操作触发了一个异常，内容没有丢失。可以点「重试」恢复，或者刷新页面。
            </p>
            {this.state.message && (
              <p className="text-xs text-gray-500 font-mono break-words mb-5 bg-gray-50 border border-gray-200 p-2">
                {this.state.message}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={this.handleRetry}
                className="bg-banana-yellow text-black font-bold border-2 border-black px-5 py-2 shadow-neo hover:bg-yellow-400 active:translate-x-[2px] active:translate-y-[2px] active:shadow-neo-hover transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                重试
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="bg-black text-white font-bold border-2 border-black px-5 py-2 shadow-neo hover:bg-gray-900 active:translate-x-[2px] active:translate-y-[2px] active:shadow-neo-hover transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                刷新页面
              </button>
            </div>
          </div>
        </div>
      );
    }
    return <React.Fragment key={this.state.resetKey}>{this.children}</React.Fragment>;
  }
}
