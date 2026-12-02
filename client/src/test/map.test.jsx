import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import ArtisanMap from '../pages/ArtisanMap.jsx';
import { renderApp } from './utils.jsx';

// Leaflet needs real layout; the map itself is covered in the browser. The list is the
// accessible alternative and is what these tests drive.
vi.mock('../components/map/MapView.jsx', () => ({ default: () => <div>map</div> }));

const AXE = { rules: { 'color-contrast': { enabled: false } } };
const items = () =>
  within(screen.getByRole('list', { name: 'Artisans on the map' })).getAllByRole('listitem');

describe('artisan map', () => {
  it('lists every placed artisan and sorts them by distance from you', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (ok) => ok({ coords: { latitude: 12.2958, longitude: 76.6394 } }),
      },
    });
    const { container } = await renderApp({ ui: <ArtisanMap /> });
    expect(await screen.findByText('12 artisans on the map')).toBeInTheDocument();
    expect(await axe(container, AXE)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: 'Near me' }));
    expect(await within(items()[0]).findByText(/km away/)).toBeInTheDocument();
    expect(items()[0]).toHaveTextContent('Mysuru');
  });

  it('plans a craft trail through the workshops you tick, and can bring you back', async () => {
    const user = userEvent.setup();
    const { container } = await renderApp({ ui: <ArtisanMap /> });
    await screen.findByText('12 artisans on the map');
    expect(screen.getByText(/First choose where you start/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Measure from'), 'Mysuru');
    await within(items()[0]).findByText(/km away/);
    expect(screen.getByText(/Tick at least two workshops/)).toBeInTheDocument();

    const boxes = screen.getAllByRole('checkbox', { name: /to the craft trail/ });
    for (const box of boxes.slice(0, 3)) await user.click(box);
    const route = screen.getByRole('list', { name: 'Your route' });
    expect(within(route).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText(/^Total: [\d.]+ km$/)).toBeInTheDocument();
    expect(screen.getByText(/We also tried all 6 possible orders/)).toBeInTheDocument();
    expect(await axe(container, AXE)).toHaveNoViolations();

    await user.click(screen.getByRole('checkbox', { name: 'Come back to the start' }));
    const legs = within(screen.getByRole('list', { name: 'Your route' })).getAllByRole('listitem');
    expect(legs).toHaveLength(4);
    expect(legs[3]).toHaveTextContent('Back to Mysuru');

    await user.click(screen.getByRole('button', { name: 'Clear trail' }));
    expect(screen.queryByRole('list', { name: 'Your route' })).not.toBeInTheDocument();
    expect(boxes.every((b) => !b.checked)).toBe(true);
  });

  it('holds at most eight workshops in one trail', async () => {
    const user = userEvent.setup();
    await renderApp({ ui: <ArtisanMap /> });
    await screen.findByText('12 artisans on the map');
    await user.selectOptions(screen.getByLabelText('Measure from'), 'Bidar');
    await within(items()[0]).findByText(/km away/);
    const boxes = screen.getAllByRole('checkbox', { name: /to the craft trail/ });
    for (const box of boxes.slice(0, 8)) await user.click(box);
    expect(screen.getByText('A trail holds at most 8 workshops.')).toBeInTheDocument();
    expect(boxes.slice(8).every((b) => b.disabled)).toBe(true);
    expect(boxes.slice(0, 8).every((b) => b.checked && !b.disabled)).toBe(true);
    expect(
      within(screen.getByRole('list', { name: 'Your route' })).getAllByRole('listitem'),
    ).toHaveLength(8);
  });

  it('lets you pick a district when your location is not available', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: { getCurrentPosition: (_ok, fail) => fail({ code: 1 }) },
    });
    await renderApp({ ui: <ArtisanMap /> });
    await screen.findByText('12 artisans on the map');
    await user.click(screen.getByRole('button', { name: 'Near me' }));
    expect(await screen.findByText(/could not get your location/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Measure from'), 'Bidar');
    expect(await within(items()[0]).findByText(/km away/)).toBeInTheDocument();
    expect(items()[0]).toHaveTextContent('Bidar');
  });
});
