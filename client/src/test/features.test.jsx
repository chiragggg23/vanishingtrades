import { screen, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { Route, Routes } from 'react-router-dom';
import PieceDetail from '../pages/PieceDetail.jsx';
import userEvent from '@testing-library/user-event';
import { SearchBox } from '../components/Filters.jsx';
import { auth, enquiries, search } from '../api/index.js';
import InboxTab from '../pages/dashboard/artisan/InboxTab.jsx';
import { signInAs } from './utils.jsx';
import { oid } from '../../../shared/seed.js';
import { renderApp } from './utils.jsx';

const AXE = { rules: { 'color-contrast': { enabled: false } } };

describe('piece page', () => {
  it('shows the piece, a way to write to the artisan and similar pieces with reasons', async () => {
    const id = oid('a3', 1);
    const { container } = await renderApp({
      route: `/gallery/${id}`,
      ui: (
        <Routes>
          <Route path="/gallery/:id" element={<PieceDetail />} />
        </Routes>
      ),
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Small rocking horse' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Write to the artisan' })).toHaveAttribute(
      'href',
      expect.stringContaining(`?craft=${id}`),
    );
    const similar = await screen.findByRole('region', { name: 'Similar pieces' });
    expect((await within(similar).findAllByRole('listitem')).length).toBeGreaterThan(0);
    expect(within(similar).getAllByText(/^Shares:/).length).toBeGreaterThan(0);
    expect(await axe(container, AXE)).toHaveNoViolations();
  });
});

describe('search suggestions', () => {
  it('suggests the right spelling and searches for it with the keyboard', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    await renderApp({
      ui: (
        <SearchBox
          value=""
          onSearch={onSearch}
          label="Search the gallery"
          suggest={(q) => search.suggest(q, 'gallery')}
        />
      ),
    });
    const box = screen.getByRole('combobox', { name: 'Search the gallery' });
    await user.type(box, 'chanapatna');
    const option = await screen.findByRole('option', { name: /Channapatna toys/ });
    expect(box).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{ArrowDown}');
    expect(box).toHaveAttribute('aria-activedescendant', option.id);
    await user.keyboard('{Enter}');
    expect(onSearch).toHaveBeenCalledWith('Channapatna toys');
    expect(box).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('enquiry unread state', () => {
  it('marks a new enquiry for the artisan and clears it when the thread is opened', async () => {
    const user = userEvent.setup();
    await signInAs('buyer');
    await enquiries.create({
      artisanId: oid('a2', 1),
      subject: 'Tops for a fair',
      message: 'Can you make forty tops?',
    });
    await auth.logout();
    await signInAs('artisan');
    await renderApp({ ui: <InboxTab /> });
    const row = (await screen.findByText('Tops for a fair')).closest('li');
    expect(within(row).getByText('New')).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: /Open letter/ }));
    await waitFor(() => expect(within(row).queryByText('New')).toBeNull());
  });
});
