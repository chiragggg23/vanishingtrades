import { screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { Route, Routes } from 'react-router-dom';
import PieceDetail from '../pages/PieceDetail.jsx';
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
    expect(within(similar).getAllByRole('listitem').length).toBeGreaterThan(0);
    expect(within(similar).getAllByText(/^Shares:/).length).toBeGreaterThan(0);
    expect(await axe(container, AXE)).toHaveNoViolations();
  });
});
