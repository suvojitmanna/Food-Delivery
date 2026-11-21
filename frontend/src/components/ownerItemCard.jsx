import axios from "axios";
import { FaTrashAlt } from "react-icons/fa";
import { FaPen } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { serverUrl } from "../config";
import { setMyShopData } from "../redux/ownerSlice";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";

const OwnerItemCard = ({ data }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleDeleteItem = async () => {
    const isConfirmed = window.confirm(
      "Are you sure you want to delete this item? This action cannot be undone."
    );

    if (!isConfirmed) return;
    try {
      const result = await axios.delete(
        `${serverUrl}/api/item/delete/${data._id}`,
        {
          withCredentials: true,
        }
      );

      dispatch(setMyShopData(result.data.shop));
      toast.success("Item Deleted");
    } catch (error) {
      console.error(error);
      toast.error("Item deletion failed");
    }
  };

  return (
    <div className="flex bg-white dark:bg-zinc-900 rounded-xl shadow-md overflow-hidden border border-[#ff4d2d]/40 dark:border-[#ff4d2d]/50 w-full max-w-2xl transition-colors duration-200">
      <div className="w-36 flex-shrink-0 bg-gray-50 dark:bg-zinc-800 aspect-square">
        <img
          src={data.image}
          alt={data.name}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex flex-col justify-between p-3 flex-1 min-w-0">
        <div>
          <h2 className="text-base font-semibold text-[#ff4d2d] truncate">
            {data.name}
          </h2>

          <div className="text-sm text-gray-600 dark:text-zinc-400 mt-0.5 space-y-0.5">
            <p>
              <span className="font-medium text-gray-700 dark:text-zinc-300">Category: </span>
              {data.category}
            </p>
            <p>
              <span className="font-medium text-gray-700 dark:text-zinc-300">Food Type: </span>
              {data.type}
            </p>
          </div>

          {data.description && (
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
              {data.description}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between mt-3">
          <div className="text-[#ff4d2d] font-bold text-lg">{data.price}</div>
          <div className="flex items-center gap-2">
            <div
              className="p-2 rounded-full cursor-pointer text-[#ff4d2d] hover:bg-[#ff4d2d]/10 dark:hover:bg-[#ff4d2d]/25 transition-colors"
              onClick={() => navigate(`/edit-item/${data._id}`)}
              title="Edit dish"
            >
              <FaPen size={16} />
            </div>
            <div
              className="p-2 rounded-full cursor-pointer text-[#ff4d2d] hover:bg-[#ff4d2d]/10 dark:hover:bg-[#ff4d2d]/25 transition-colors"
              onClick={handleDeleteItem}
              title="Delete dish"
            >
              <FaTrashAlt size={16} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OwnerItemCard;
