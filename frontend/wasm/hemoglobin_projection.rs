//! Display projection for the bundled 574 alpha-carbon coordinates of human 4HHB.
//! No IO, molecular operations, dependencies, or sequence input.
const POINT_CAPACITY: usize = 574;
const VALUE_CAPACITY: usize = POINT_CAPACITY * 3;
static mut VALUES: [f64; VALUE_CAPACITY] = [0.0; VALUE_CAPACITY];

fn project_point(p: [f64; 3], cy: f64, sy: f64, cp: f64, sp: f64, scale: f64) -> [f64; 3] {
    let [x, y, z] = p;
    let yaw_z = -x * sy + z * cy;
    [
        110.0 + scale * (x * cy + z * sy),
        92.0 - scale * (y * cp - yaw_z * sp),
        y * sp + yaw_z * cp,
    ]
}

#[no_mangle]
pub extern "C" fn display_capacity() -> u32 {
    POINT_CAPACITY as u32
}

#[no_mangle]
pub extern "C" fn display_buffer() -> *mut f64 {
    std::ptr::addr_of_mut!(VALUES).cast::<f64>()
}

#[no_mangle]
pub extern "C" fn project_display(count: u32, cy: f64, sy: f64, cp: f64, sp: f64, scale: f64) -> u32 {
    if count == 0 || count > display_capacity()
        || ![cy, sy, cp, sp, scale].iter().all(|v| v.is_finite()) || scale <= 0.0
    {
        return 0;
    }
    // The browser invokes this single-threaded function synchronously. Each row is
    // three f64 values in the fixed module-owned buffer; count was bounded above.
    let ptr = display_buffer();
    for i in 0..(count as usize) {
        unsafe {
            let row = ptr.add(i * 3);
            let src = [row.read(), row.add(1).read(), row.add(2).read()];
            if !src.iter().all(|v| v.is_finite()) {
                return 0;
            }
            let dst = project_point(src, cy, sy, cp, sp, scale);
            row.write(dst[0]);
            row.add(1).write(dst[1]);
            row.add(2).write(dst[2]);
        }
    }
    count
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn projects_center_and_known_yaw() {
        assert_eq!(project_point([0., 0., 0.], 1., 0., 1., 0., 2.), [110., 92., 0.]);
        assert_eq!(project_point([1., 2., 3.], 0., 1., 1., 0., 2.), [116., 88., -1.]);
    }

    #[test]
    fn rejects_bad_projection_parameters() {
        assert_eq!(project_display(575, 1., 0., 1., 0., 1.), 0);
        assert_eq!(project_display(1, 1., 0., 1., 0., f64::NAN), 0);
        assert_eq!(project_display(1, 1., 0., 1., 0., -1.), 0);
    }
}
