"""Offline checks for ref_photos.py:  python3 -m unittest discover tools"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ref_photos as rp  # noqa: E402

def item(id, lat, lon, az, fov=None, **extra):
    return dict(id=id, geometry=dict(coordinates=[lon, lat]), providers=[dict(name='someone')],
                properties={'view:azimuth': az, 'pers:interior_orientation': {'field_of_view': fov}} | extra.pop('props', {}), **extra)

class RefPhotos(unittest.TestCase):
    def test_points_every_step_with_the_riding_heading(self):
        n = 2001                                    # 2 km due east along a parallel, 1 m apart
        route = dict(s=list(range(n)), lat=[48.0] * n, lon=[16.0 + i / (111320.0 * 0.66913) for i in range(n)])
        pts = rp.points(route)
        self.assertEqual([p[0] for p in pts], [0, 0.5, 1.0, 1.5])
        for p in pts: self.assertAlmostEqual(p[3], 90, delta=0.5)

    def test_licence_from_property_then_link_then_unknown(self):
        self.assertEqual(rp.licence(dict(properties=dict(license='CC-BY-SA-4.0'))), 'CC-BY-SA-4.0')
        self.assertEqual(rp.licence(dict(properties={}, links=[dict(rel='license', title='etalab-2.0')])), 'etalab-2.0')
        self.assertEqual(rp.licence(dict(properties={})), 'unknown')

    def test_best_takes_the_nearest_photo_facing_along_the_road(self):
        la, lo = 48.0, 16.0
        c = [rp.panoramax(item('far', la + 20 / 111320, lo, 90)),          # 20 m away: too far
             rp.panoramax(item('back', la + 3 / 111320, lo, 270)),         # near, but looking back
             rp.panoramax(item('ok', la + 8 / 111320, lo, 110)),           # 20 deg off: fine
             rp.panoramax(item('pano', la + 5 / 111320, lo, 270, fov=360))]  # 360 deg: any heading
        self.assertEqual(rp.best(c, la, lo, 90)['id'], 'pano')
        self.assertEqual(rp.best(c[:3], la, lo, 90)['id'], 'ok')
        self.assertIsNone(rp.best(c[:2], la, lo, 90))

    def test_mapillary_rows_carry_their_licence(self):
        r = rp.mapillary(dict(id=7, compass_angle=12.5, is_pano=False, creator=dict(username='u'), geometry=dict(coordinates=[16, 48])))
        self.assertEqual((r['id'], r['licence'], r['author']), ('7', rp.MAPILLARY_LICENCE, 'u'))

if __name__ == '__main__':
    unittest.main()
