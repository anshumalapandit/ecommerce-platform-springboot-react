import { FaShoppingCart } from 'react-icons/fa';
import OrderTable from './OrderTable';
import { useSelector } from 'react-redux';
import useOrderFilter from '../../../hooks/useOrderFilter';
import Loader from '../../shared/Loader';
import ErrorPage from '../../shared/ErrorPage';

const Orders = () => {
    const { adminOrder, pagination, loading, error } = useSelector(state => state.order);
    useOrderFilter();
    if (loading || (!adminOrder && !error)) return <Loader text="Loading orders..." />;
    if (error) return <ErrorPage message={error} />;
    return <div className="pb-6 pt-8">
      {!adminOrder.length ? <div className="flex flex-col items-center justify-center text-gray-600 py-10">
          <FaShoppingCart size={50} className="mb-3" />
          <h2 className="text-2xl font-semibold">No Orders Placed Yet</h2>
        </div> : <OrderTable adminOrder={adminOrder} pagination={pagination} />}
    </div>;
};
export default Orders;
