import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import HistorySiteApp from './HistorySiteApp';
import { PortfolioHome } from './components/PortfolioHome';
import { content } from './content';
import { parseSiteDocument, parseResumeDocument, stripTranslationMetadata } from './content/schema';
import { validSiteFixture, validResumeFixture } from './content/test-fixtures';
import { posts } from './posts';

describe('App', () => {
  it('renders a validated reordered fixture in CMS section order', () => {
    const copy = {
      ...stripTranslationMetadata(parseSiteDocument({
        ...validSiteFixture,
        homeSectionOrder: ['contact', 'about', 'resumeProjects', 'experience', 'resume', 'projects', 'buildLog']
      }, 'site.yml')),
      resume: stripTranslationMetadata(parseResumeDocument(validResumeFixture, 'resume.yml'))
    };
    render(<PortfolioHome copy={copy} posts={[]} />);
    const headings = ['联系', '关于', '项目经验', '工作经历', '简历', '项目', '最新日志']
      .map((name) => screen.getByRole('heading', { level: 2, name }));
    headings.slice(1).forEach((heading, index) => {
      expect(headings[index].compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('omits empty hero media and renders configured avatar and resume download', () => {
    const original = { ...content.en.profile };
    try {
      const { unmount } = render(<App />);
      expect(document.querySelector('#home img')).not.toBeInTheDocument();
      expect(document.querySelector('#home a[download]')).not.toBeInTheDocument();
      unmount();
      content.en.profile.avatar = '/avatar.png';
      content.en.profile.resumeDownload = '/resume.pdf';
      render(<App />);
      const avatar = screen.getByRole('img', { name: /MengLong Wang/ });
      expect(avatar).toHaveAttribute('src', '/avatar.png');
      expect(avatar).toHaveAttribute('width');
      expect(avatar).toHaveAttribute('height');
      expect(document.querySelector('#home a[download]')).toHaveAttribute('href', '/resume.pdf');
    } finally {
      Object.assign(content.en.profile, original);
    }
  });
  const scrollIntoView = vi.fn();
  let originalHead: string;
  let originalBodyClass: string;
  let originalLang: string;
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

  beforeEach(() => {
    originalLang = document.documentElement.lang;
    document.documentElement.lang = 'en';
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    originalHead = document.head.innerHTML;
    originalBodyClass = document.body.className;
    document.head.innerHTML = '<meta name="description" content=""><meta name="theme-color" content="">';
    document.body.classList.remove('history-route');
    localStorage.clear();
    window.location.hash = '';
    scrollIntoView.mockClear();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    document.documentElement.lang = originalLang;
    document.head.innerHTML = originalHead;
    document.body.className = originalBodyClass;
  });

  it('renders the English portfolio homepage by default', () => {
    render(<App />);

    expect(screen.getAllByText('MengLong Wang').length).toBeGreaterThan(0);
    expect(screen.getByText('I build AI applications you can test, from in-car voice to knowledge-base Q&A.')).toBeInTheDocument();
    expect(screen.getByText('Shanghai, China')).toBeInTheDocument();
    expect(screen.getByText('Henan Finance University')).toBeInTheDocument();
    expect(screen.getByText('SAIC Mobility Technology Co., Ltd.')).toBeInTheDocument();
    expect(screen.getByText('Google AAA In-vehicle AI Agent (Voice 3.0)')).toBeInTheDocument();
    expect(screen.getByText('Microsoft InCarVA Voice Assistant (Voice 2.0 / 3.0)')).toBeInTheDocument();
    expect(screen.getAllByText('wml565868@gmail.com').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '中' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('AI Chat Playground with model switching')).toBeInTheDocument();
  });

  it('switches to Chinese and persists the preference', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '中' }));

    expect(screen.getByText('从车载语音到知识库问答，我构建可验证的 AI 应用。')).toBeInTheDocument();
    expect(screen.getByText('中国上海')).toBeInTheDocument();
    expect(screen.getByText('河南财政金融学院')).toBeInTheDocument();
    expect(screen.getByText('上汽海外出行科技有限公司')).toBeInTheDocument();
    expect(screen.getByText('谷歌 AAA 车载 AI Agent（Voice 3.0）')).toBeInTheDocument();
    expect(screen.getByText('微软车载语音助手 InCarVA（Voice 2.0 / 3.0）')).toBeInTheDocument();
    expect(localStorage.getItem('portfolio-language')).toBe('zh');
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(document.title).toBe('王梦龙 | 作品集 + 构建日志');
    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(document.documentElement.lang).toBe('en');
  });

  it.each(['en', 'zh'])('links the %s requirement review card to the actual demo', (language) => {
    localStorage.setItem('portfolio-language', language);
    render(<App />);

    const card = screen.getByRole('heading', { level: 3, name: /^Requirement Review Agent/ })
      .closest('article')!;
    expect(within(card).getByRole('link', { name: language === 'zh' ? '体验需求评审' : 'Try the reviewer' }))
      .toHaveAttribute('href', 'https://requirement-review.onrender.com/');
    expect(within(card).getByRole('link', { name: 'GitHub' }))
      .toHaveAttribute('href', 'https://github.com/wml516518/requirement-review-agent');
  });

  it.each(['en', 'zh'])('links the %s knowledgeops card to its same-origin demo', (language) => {
    localStorage.setItem('portfolio-language', language);
    render(<App />);

    const projectSection = document.getElementById('projects')!;
    const heading = within(projectSection).getByRole('heading', { level: 3, name: /^KnowledgeOps RAG/ });
    const card = heading.closest('article')!;
    expect(within(card).getByRole('link', { name: language === 'zh' ? '体验知识库问答' : 'Try knowledge-base Q&A' }))
      .toHaveAttribute('href', '/apps/knowledgeops-rag/');
    expect(within(card).getByRole('link', { name: 'GitHub' }))
      .toHaveAttribute('href', 'https://github.com/wml516518/knowledgeops-rag');
  });

  it('features Weekend Merge in the bilingual project and resume sections', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getAllByText('Weekend Merge').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('button', { name: /View technical details/ })).toHaveLength(7);
    const projectSection = document.getElementById('projects')!;
    const englishCard = within(projectSection).getByRole('heading', { level: 3, name: 'Weekend Merge' }).closest('article')!;
    expect(within(englishCard).getByRole('link', { name: 'Try the planning demo' }))
      .toHaveAttribute('href', 'https://weekendmerge.ailoong.net.cn/#demo');
    expect(within(englishCard).getByRole('link', { name: 'GitHub' }))
      .toHaveAttribute('href', 'https://github.com/wml516518/weekend-merge');
    expect(screen.getByText(
      'Two-person to six-person weekend negotiation AI Agent, where members independently fill in preferences; DeepSeek generates three compromise plans through controlled tool calling, and after feedback, only reorders affected segments.'
    )).toBeInTheDocument();
    expect(within(englishCard).queryByText(/Agent orchestration failure: keep plans deliverable/))
      .not.toBeInTheDocument();
    const englishDetails = within(englishCard).getByRole('button', {
      name: /View technical details.*Agent orchestration failure/i
    });
    expect(englishDetails).toHaveAttribute('aria-expanded', 'false');
    await user.click(englishDetails);
    expect(englishDetails).toHaveAttribute('aria-expanded', 'true');
    expect(within(englishCard).getByText(/Agent orchestration failure: keep plans deliverable/))
      .toBeVisible();
    expect(within(englishCard).getByText(/contract validation/i)).toBeInTheDocument();
    expect(within(englishCard).getByRole('button', { name: /Hide technical details/ }))
      .toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: '中' }));

    expect(screen.getAllByText('Weekend Merge / 周末共识局').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(
      '2–6 人周末协商 Agent，成员独立填写偏好，DeepSeek 通过受控工具调用生成三套折中方案，并在否决后只重排受影响区段。'
    )).toBeInTheDocument();
    const chineseCard = within(projectSection).getByRole('heading', { level: 3, name: 'Weekend Merge / 周末共识局' }).closest('article')!;
    expect(within(chineseCard).getByRole('button', { name: /收起技术详解.*Agent 编排失败/ }))
      .toHaveAttribute('aria-expanded', 'true');
    await user.click(within(chineseCard).getByRole('button', { name: /收起技术详解.*Agent 编排失败/ }));
    expect(within(chineseCard).queryByText(/Agent 编排失败时，怎样让计划仍然可交付/))
      .not.toBeInTheDocument();
    await user.click(within(chineseCard).getByRole('button', { name: /^技术详解.*Agent 编排失败/ }));
    expect(within(chineseCard).getByText(/Agent 编排失败时，怎样让计划仍然可交付/))
      .toBeVisible();
    expect(screen.getByText(
      '面向 2–6 人周末协商的可观察 AI Agent，成员通过邀请链接独立填写偏好，DeepSeek 调用受控工具生成三套折中行程，并在否决地点后仅重排受影响区段。'
    )).toBeInTheDocument();
  });

  it('introduces AI Passport without presenting a hardware demo', async () => {
    const user = userEvent.setup();
    render(<App />);

    const projectSection = document.getElementById('projects')!;
    const englishCard = within(projectSection).getByRole('heading', {
      level: 3,
      name: 'AI Passport ESP32 Pet Badge'
    }).closest('article')!;
    expect(within(englishCard).getByText('Hardware prototype')).toBeInTheDocument();
    expect(within(englishCard).queryByRole('link', { name: 'GitHub' })).not.toBeInTheDocument();
    expect(within(englishCard).queryByRole('link')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '中' }));

    const chineseCard = within(projectSection).getByRole('heading', {
      level: 3,
      name: 'AI Passport / ESP32 宠物徽章'
    }).closest('article')!;
    expect(within(chineseCard).getByText('硬件原型')).toBeInTheDocument();
    expect(within(chineseCard).getByText(/长按进入语音页/)).toBeInTheDocument();
    expect(within(chineseCard).queryByRole('link', { name: /Live|在线/ })).not.toBeInTheDocument();
  });

  it('opens the complete build log index from the homepage', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: 'All posts' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Build Log' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/build-log');
    expect(screen.getByRole('link', { name: 'AI Chat Playground with model switching' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'KnowledgeOps RAG document Q&A' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Portfolio homepage and public build log' })).toBeInTheDocument();
  });

  it('renders a Markdown article from a direct link', () => {
    window.location.hash = '#/build-log/ai-chat-playground';
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'AI Chat Playground with model switching' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Product direction' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to all posts' })).toBeInTheDocument();
  });

  it('hides a draft from the homepage, index, and direct article route', () => {
    const draft = { ...posts.find((post) => post.language === 'en')!, slug: 'private-draft', title: 'Private draft title', draft: true };
    posts.unshift(draft);
    try {
      for (const hash of ['', '#/build-log', '#/build-log/private-draft']) {
        window.location.hash = hash;
        const view = render(<App />);
        expect(screen.queryByText('Private draft title')).not.toBeInTheDocument();
        if (hash.endsWith('/private-draft')) expect(screen.getByRole('heading', { name: 'Article not found' })).toBeInTheDocument();
        view.unmount();
      }
    } finally {
      posts.splice(posts.indexOf(draft), 1);
    }
  });

  it('renders optional cover media on previews, the index, and articles', () => {
    const post = posts.find((entry) => entry.language === 'en')!;
    const original = post.coverImage;
    try {
      post.coverImage = '';
      let view = render(<App />);
      expect(screen.queryByRole('img', { name: post.title })).not.toBeInTheDocument();
      view.unmount();
      post.coverImage = '/uploads/cover.webp';
      for (const hash of ['', '#/build-log', `#/build-log/${post.slug}`]) {
        window.location.hash = hash;
        view = render(<App />);
        const image = screen.getByRole('img', { name: post.title });
        expect(image).toHaveAttribute('src', '/uploads/cover.webp');
        expect(image).toHaveAttribute('width', '1600');
        expect(image).toHaveAttribute('height', '900');
        if (hash !== `#/build-log/${post.slug}`) expect(image).toHaveAttribute('loading', 'lazy');
        view.unmount();
      }
    } finally {
      post.coverImage = original;
    }
  });

  it('returns to and scrolls to homepage sections from an article', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/build-log/ai-chat-playground';
    render(<App />);

    await user.click(screen.getByRole('link', { name: 'Projects' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Projects' })).toBeInTheDocument();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(window.location.hash).toBe('#projects');
  });

  it('shows a localized not-found state for an unknown article', () => {
    window.location.hash = '#/build-log/missing-article';
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Article not found' })).toBeInTheDocument();
  });

  it('keeps the current article when switching language', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/build-log/portfolio-homepage';
    render(<App />);

    await user.click(screen.getByRole('button', { name: '中' }));

    expect(screen.getByRole('heading', { level: 1, name: '个人主页和公开构建日志' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '为什么要做这个网站' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '标签' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/build-log/portfolio-homepage');
  });

  it('features History Galaxy first without mounting the 3D experience', () => {
    render(<App />);

    const projects = document.getElementById('projects')!;
    expect(within(projects).getAllByRole('article')[0]).toContainElement(
      screen.getByRole('heading', { level: 3, name: 'History Galaxy' })
    );
    expect(screen.getByRole('link', { name: /Enter the galaxy/ })).toHaveAttribute('href', '/apps/history-galaxy/');
    expect(screen.queryByLabelText('三维历史时间轴')).not.toBeInTheDocument();
    expect(document.querySelector('canvas')).not.toBeInTheDocument();
  });

  it('localizes the featured History Galaxy project', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '中' }));

    expect(screen.getByRole('heading', { level: 3, name: '历史星河' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /进入星河/ })).toHaveAttribute('href', '/apps/history-galaxy/');
  });

  it('redirects an old history archive link without loading the scene in the portfolio', () => {
    window.location.hash = '#/history-galaxy/event/zhenguan?q=唐';
    const navigate = vi.fn();
    render(<App navigate={navigate} />);
    expect(navigate).toHaveBeenCalledWith('/apps/history-galaxy/#/history-galaxy/event/zhenguan?q=%E5%94%90');
    expect(screen.getByRole('link', { name: '进入历史星河' })).toHaveAttribute('href', '/apps/history-galaxy/#/history-galaxy/event/zhenguan?q=%E5%94%90');
    expect(document.querySelector('canvas')).not.toBeInTheDocument();
  });

  it('cleans up history viewport mode on unmount', () => {
    window.location.hash = '#/history-galaxy';
    const { unmount } = render(<HistorySiteApp />);
    expect(document.body).toHaveClass('history-route');
    expect(document.documentElement.lang).toBe('zh-CN');
    unmount();
    expect(document.body).not.toHaveClass('history-route');
    expect(document.documentElement.lang).toBe('en');
  });

  it('opens the shareable Build Log route from the hero action', async () => {
    const user = userEvent.setup();
    render(<App />);

    const hero = document.getElementById('home')!;
    await user.click(within(hero).getByRole('link', { name: 'Read Log' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Build Log' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/build-log');
  });

  it('scrolls #home to the document top instead of the hero section', () => {
    window.location.hash = '#home';
    render(<App />);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('opens the standalone history site at its root and links back to the portfolio', async () => {
    render(<HistorySiteApp />);
    expect(await screen.findByRole('link', { name: '返回主页' })).toHaveAttribute('href', '/#projects');
    expect(window.location.hash).toBe('#/history-galaxy');
    expect(document.documentElement.lang).toBe('zh-CN');
  });

});
