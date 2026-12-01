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
