import React from 'react';

interface State {
  hasError: boolean;
}

interface Props {
  children: React.ReactNode;
}

/** 兜底：任何渲染异常都不再整页白屏，给用户一个可恢复的入口 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };
  private children: React.ReactNode;

  constructor(props: Props) {
    super(props);
    this.children = props.children;
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[App] 渲染异常已拦截：', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-banana-yellow flex items-center justify-center p-6 font-sans">
          <div className="bg-white border-2 border-black shadow-neo p-6 md:p-8 max-w-md w-full">
            <h1 className="text-xl md:text-2xl font-black mb-2">页面出了点问题</h1>
            <p className="text-sm text-gray-700 mb-5">
              刚才的操作触发了一个异常，内容没有丢失。刷新页面即可继续。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-black text-white font-bold border-2 border-black px-5 py-2 shadow-neo hover:bg-gray-900 active:translate-x-[2px] active:translate-y-[2px] active:shadow-neo-hover transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              刷新页面
            </button>
          </div>
        </div>
      );
    }
    return this.children;
  }
}
